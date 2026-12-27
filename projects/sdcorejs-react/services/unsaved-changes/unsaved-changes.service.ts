import type { PageScope } from '../../core/page-scope.js';
import { VI_MESSAGES } from '../../i18n/locales/vi/index.js';
import type { SdConfirmService } from '../confirm/confirm.service.js';
import { ValueChannel, type SdValueObserver } from '../subscription.js';
import { askWithBrowser, askWithDialog, type UnsavedChangesText } from './unsaved-changes.dialog.js';
import type {
  ISdUnsavedChangesConfiguration,
  SdUnsavedChangesConfirmOptions,
  SdUnsavedChangesConfirmationAdapter,
  SdUnsavedChangesDirtySource,
  SdUnsavedChangesRegistration,
  SdUnsavedChangesWatcher,
  SdUnsavedChangesWindow,
} from './unsaved-changes.model.js';

type Action = 'save' | 'reset' | 'discard';
interface Entry {
  readonly watcher: SdUnsavedChangesWatcher;
  /** The page it belongs to, when that page can wait in the background. */
  readonly owner: PageScope | null;
  readonly registration: SdUnsavedChangesRegistration;
  override?: boolean;
  destroyed: boolean;
  stop?: () => void;
}
interface Prompt {
  /** What the question is about. */
  readonly entries: readonly Entry[];
  readonly asked: Promise<boolean>;
  /** Entries whose save or discard has started. */
  readonly acting: Entry[];
  /** A callback can succeed and leave its source dirty. The same answer never runs it twice. */
  readonly stillDirty: Set<Entry>;
}
const none: ReadonlySet<Entry> = new Set();
type Filter = (entry: Entry) => boolean;
const everything: Filter = () => true;
/** Pages in the background stay alive when the user leaves the open one. */
const onScreen: Filter = ({ owner }) => !owner || owner.active;

function read(source: SdUnsavedChangesDirtySource) {
  if (typeof source === 'boolean') return source;
  return typeof source === 'function' ? !!source() : source.value;
}

/** Ask before unsaved work is lost, in one place for a form, a dialog, a tab and the page. */
export class SdUnsavedChangesService {
  readonly #window: SdUnsavedChangesWindow | null;
  readonly #adapter: SdUnsavedChangesConfirmationAdapter;
  readonly #message?: string;
  readonly #entries: Entry[] = [];
  readonly #registrations = new ValueChannel<readonly SdUnsavedChangesRegistration[]>([]);
  readonly #dirty = new ValueChannel(false);
  readonly #prompts = new Map<unknown, Prompt>();
  #text: UnsavedChangesText = (name) => VI_MESSAGES[`core.service.unsaved-changes.${name}`];
  #guarding = false;
  /** The page whose tab is about to close. */
  #closing?: PageScope;

  /** Without a confirm service the browser asks. SdServicesProvider passes its own. */
  constructor(
    configuration: ISdUnsavedChangesConfiguration = {},
    document?: Document | null,
    confirm?: SdConfirmService,
  ) {
    const page = document === undefined ? globalThis.document : document;
    const target = configuration.window === undefined ? (page?.defaultView ?? null) : configuration.window;
    this.#window = target;
    this.#message = configuration.message;
    const text: UnsavedChangesText = (name) => this.#text(name);
    const browser = askWithBrowser(target, text);
    this.#adapter = configuration.adapter ?? (confirm ? askWithDialog(confirm, browser, text) : browser);
  }
  get registrations(): SdValueObserver<readonly SdUnsavedChangesRegistration[]> {
    return this.#registrations;
  }
  /** Also true while a watcher fails to say whether it changed. */
  get dirty(): SdValueObserver<boolean> {
    return this.#dirty;
  }
  /** @internal The provider keeps the texts in the current language. */
  translate(text: UnsavedChangesText) {
    this.#text = text;
  }
  /** Add a watcher. The same id in the same scope returns the registration that is already there. */
  register(watcher: SdUnsavedChangesWatcher): SdUnsavedChangesRegistration {
    return this.registerFor(null, watcher);
  }
  /** @internal Two tabs of the same page each have a registration of their own. */
  registerFor(owner: PageScope | null, watcher: SdUnsavedChangesWatcher): SdUnsavedChangesRegistration {
    if (this.#dirty.closed) throw new Error('SdUnsavedChangesService was destroyed');
    const existing = this.#entries.find(
      ({ watcher: other, owner: page }) =>
        page === owner && other.id === watcher.id && Object.is(other.scope, watcher.scope),
    );
    if (existing) {
      if (existing.watcher !== watcher) clean(watcher);
      return existing.registration;
    }
    const entry: Entry = {
      watcher,
      owner,
      registration: this.#registration(watcher, () => entry),
      destroyed: false,
    };
    this.#entries.push(entry);
    const { isDirty } = watcher;
    if (typeof isDirty === 'object') {
      let last = isDirty.value;
      entry.stop = isDirty.subscribe((value) => {
        if (value === last) return;
        last = value;
        entry.override = undefined;
        this.#update();
      });
    }
    this.#publish();
    return entry.registration;
  }
  /** Also true when a watcher fails to say whether it changed. */
  hasChanges(scope?: unknown): boolean {
    return this.#scoped(scope).some((entry) => isChangedOr(true, entry));
  }
  /**
   * Ask when there are changes. True means the caller can continue. Callers of one scope share a question.
   * The answer covers only what the question was about. A part that changed meanwhile is asked about once
   * more. A watcher that fails keeps the user on the page.
   */
  confirmLeave(options: SdUnsavedChangesConfirmOptions = {}): Promise<boolean> {
    const page = this.#closing;
    let include = everything;
    if (options.reason === 'navigation') include = onScreen;
    else if (options.reason === 'close') include = page ? ({ owner }) => !owner || owner === page : onScreen;
    return this.#confirm(options, include, none, false);
  }
  /** @internal A question that `run` asks before it returns is about this page, which may be in the background. */
  askAbout<T>(page: PageScope, run: () => T): T {
    const before = this.#closing;
    this.#closing = page;
    try {
      return run();
    } finally {
      this.#closing = before;
    }
  }
  /** @internal Ask about one page that is about to close. True when there is nothing to ask. */
  confirmClose(owner: PageScope): true | Promise<boolean> {
    const mine: Filter = (entry) => entry.owner === owner;
    if (!this.#entries.some((entry) => mine(entry) && isChangedOr(true, entry))) return true;
    return this.#confirm({ reason: 'close' }, mine, none, false);
  }
  /** Save in the order of registration. Stops and returns false at the first failure. */
  saveAll(scope?: unknown) {
    return this.#runAll('save', scope);
  }
  resetAll(scope?: unknown) {
    return this.#runAll('reset', scope);
  }
  discardAll(scope?: unknown) {
    return this.#runAll('discard', scope);
  }
  destroy() {
    for (const entry of [...this.#entries]) this.#remove(entry);
    this.#registrations.complete();
    this.#dirty.complete();
    this.#prompts.clear();
  }

  #confirm(
    options: SdUnsavedChangesConfirmOptions,
    include: Filter,
    answered: ReadonlySet<Entry>,
    followUp: boolean,
  ): Promise<boolean> {
    const { scope, reason = 'manual', adapter = this.#adapter } = options;
    const open = this.#prompts.get(scope);
    let entries: Entry[];
    let canSave: boolean;
    try {
      entries = this.#changed(scope, answered, include);
      // A running save can still fail after it cleared its source. Stay, but do not wait for it: a save
      // that navigates would wait for itself.
      if (!entries.length)
        return Promise.resolve(!open?.acting.some((entry) => include(entry) && !answered.has(entry)));
      canSave = entries.every(savesChanges);
    } catch {
      return Promise.resolve(false);
    }
    if (open) {
      // The open question does not cover all of these. Ask about the rest when its answer lets the user go.
      if (!followUp && !entries.every((entry) => open.entries.includes(entry)))
        return open.asked.then(
          (leave) =>
            leave && this.#confirm(options, include, new Set([...answered, ...open.stillDirty]), false),
        );
      return this.#askRest(open, options, include, answered, followUp);
    }
    let settle!: (leave: boolean) => void;
    const prompt: Prompt = {
      entries,
      asked: new Promise((resolve) => (settle = resolve)),
      acting: [],
      stillDirty: new Set(),
    };
    // The adapter can ask again before it returns. That call has to find this question.
    this.#prompts.set(scope, prompt);
    const finish = (leave: boolean) => {
      if (this.#prompts.get(scope) === prompt) this.#prompts.delete(scope);
      settle(leave);
    };
    const ask = async () => {
      const watchers = entries.map(({ registration }) => registration);
      const message = this.#messageOf(watchers);
      const answer = await adapter.confirm({ reason, scope, message, watchers, canSave });
      const action = answer === true ? 'discard' : answer;
      if (action !== 'save' && action !== 'discard') return false;
      const changed = entries.filter(isChanged);
      if (action === 'save' && !(canSave && changed.every(savesChanges))) return false;
      prompt.acting.push(...changed);
      for (const entry of changed) {
        // Saving one part can change what the next one can do.
        if (action === 'save' && !entry.destroyed && !savesChanges(entry)) return false;
        if (!(await this.#run(entry, action))) return false;
        if (isChanged(entry)) prompt.stillDirty.add(entry);
      }
      return true;
    };
    void ask().then(finish, () => finish(false));
    return this.#askRest(prompt, options, include, answered, followUp);
  }
  /** Ask once about what changed while the question was open. After that, stay when something is left. */
  async #askRest(
    prompt: Prompt,
    options: SdUnsavedChangesConfirmOptions,
    include: Filter,
    answered: ReadonlySet<Entry>,
    followUp: boolean,
  ): Promise<boolean> {
    if (!(await prompt.asked)) return false;
    const done = new Set([...answered, ...prompt.stillDirty]);
    if (!followUp) return this.#confirm(options, include, done, true);
    try {
      return !this.#changed(options.scope, done, include).length;
    } catch {
      return false;
    }
  }

  #registration(watcher: SdUnsavedChangesWatcher, entry: () => Entry): SdUnsavedChangesRegistration {
    const overrule = (value: boolean) => () => {
      entry().override = value;
      this.#update();
    };
    const run = (action: Action) => () => this.#run(entry(), action);
    const { id, scope, message } = watcher;
    return {
      id,
      scope,
      message,
      get destroyed() {
        return entry().destroyed;
      },
      get dirty() {
        return isChanged(entry());
      },
      markDirty: overrule(true),
      markPristine: overrule(false),
      save: run('save'),
      reset: run('reset'),
      discard: run('discard'),
      destroy: () => {
        if (!entry().destroyed) this.#remove(entry());
      },
    };
  }
  #remove(entry: Entry) {
    entry.destroyed = true;
    entry.stop?.();
    clean(entry.watcher);
    this.#entries.splice(this.#entries.indexOf(entry), 1);
    this.#publish();
  }
  #publish() {
    this.#registrations.next(this.#entries.map(({ registration }) => registration));
    this.#update();
  }
  #scoped(scope?: unknown) {
    return this.#entries.filter(({ watcher }) => scope === undefined || Object.is(watcher.scope, scope));
  }
  /** Throws when one of these watchers cannot say whether it changed. */
  #changed(scope?: unknown, answered = none, include = everything) {
    return this.#scoped(scope).filter((entry) => include(entry) && !answered.has(entry) && isChanged(entry));
  }
  #messageOf(watchers: readonly SdUnsavedChangesRegistration[]) {
    return watchers.find(({ message }) => message)?.message ?? this.#message ?? this.#text('message');
  }
  #update() {
    const dirty = this.hasChanges();
    if (dirty !== this.#dirty.value) this.#dirty.next(dirty);
    // Some browsers do not cache a page with this listener, so add it only when it can matter.
    const guard = dirty || this.#entries.some(({ watcher }) => typeof watcher.isDirty === 'function');
    if (guard === this.#guarding) return;
    this.#guarding = guard;
    if (guard) this.#window?.addEventListener('beforeunload', this.#onLeave);
    else this.#window?.removeEventListener('beforeunload', this.#onLeave);
  }
  readonly #onLeave = (event: BeforeUnloadEvent) => {
    if (!this.hasChanges()) return;
    event.preventDefault();
    const changed = this.#entries.filter((entry) => isChangedOr(false, entry));
    // Older browsers need the return value. All of them show their own text.
    event.returnValue = this.#messageOf(changed.map(({ registration }) => registration));
  };
  async #runAll(action: Action, scope?: unknown) {
    for (const entry of this.#changed(scope)) if (!(await this.#run(entry, action))) return false;
    return true;
  }
  async #run(entry: Entry, action: Action) {
    if (entry.destroyed) return true;
    try {
      const callback = entry.watcher[action];
      if (callback && (await callback()) === false) return false;
      // The owner of a callback updates its own source. Without one, only the service can note it.
      entry.override = callback ? undefined : false;
      this.#update();
      return true;
    } catch {
      return false;
    }
  }
}

function isChanged({ watcher, override, destroyed }: Entry) {
  return !destroyed && (override ?? read(watcher.isDirty));
}
/** Nobody knows what a failing watcher holds. Protecting the page counts it as changed. */
function isChangedOr(unknown: boolean, entry: Entry) {
  try {
    return isChanged(entry);
  } catch {
    return unknown;
  }
}
/** Without a callback, `save` only notes that nothing changed. Never offer that as saving. */
function savesChanges({ watcher }: Entry) {
  return !!watcher.save && watcher.canSave !== false;
}
function clean(watcher: SdUnsavedChangesWatcher) {
  try {
    watcher.cleanup?.();
  } catch {
    // A failing cleanup must not stop the others.
  }
}

/** A `beforeClose` for a modal, drawer, window or tab. */
export function createSdUnsavedChangesCloseGuard(
  service: SdUnsavedChangesService,
  options: Omit<SdUnsavedChangesConfirmOptions, 'reason'> = {},
): () => Promise<boolean> {
  return () => service.confirmLeave({ ...options, reason: 'close' });
}
