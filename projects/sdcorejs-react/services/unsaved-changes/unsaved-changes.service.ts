import { VI_MESSAGES } from '../../i18n/locales/vi/index.js';
import { ValueChannel, type SdValueObserver } from '../subscription.js';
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
  readonly registration: SdUnsavedChangesRegistration;
  override?: boolean;
  destroyed: boolean;
  stop?: () => void;
}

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
  readonly #prompts = new Map<unknown, Promise<boolean>>();
  #fallback = VI_MESSAGES['core.service.unsaved-changes.message'];
  #guarding = false;

  constructor(configuration: ISdUnsavedChangesConfiguration = {}, document?: Document | null) {
    const page = document === undefined ? globalThis.document : document;
    const target = configuration.window === undefined ? (page?.defaultView ?? null) : configuration.window;
    this.#window = target;
    this.#message = configuration.message;
    this.#adapter = configuration.adapter ?? {
      confirm: ({ message }) => (target?.confirm?.(message) ? 'discard' : 'cancel'),
    };
  }
  get registrations(): SdValueObserver<readonly SdUnsavedChangesRegistration[]> {
    return this.#registrations;
  }
  get dirty(): SdValueObserver<boolean> {
    return this.#dirty;
  }
  /** @internal The provider keeps the default message in the current language. */
  translate(message: string) {
    this.#fallback = message;
  }
  /** Add a watcher. The same id in the same scope returns the registration that is already there. */
  register(watcher: SdUnsavedChangesWatcher): SdUnsavedChangesRegistration {
    if (this.#dirty.closed) throw new Error('SdUnsavedChangesService was destroyed');
    const existing = this.#entries.find(
      ({ watcher: other }) => other.id === watcher.id && Object.is(other.scope, watcher.scope),
    );
    if (existing) {
      if (existing.watcher !== watcher) clean(watcher);
      return existing.registration;
    }
    const entry: Entry = {
      watcher,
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
  hasChanges(scope?: unknown): boolean {
    return this.#changed(scope).length > 0;
  }
  /** Ask when there are changes. True means the caller can continue. Callers of one scope share a question. */
  confirmLeave({
    scope,
    reason = 'manual',
    adapter = this.#adapter,
  }: SdUnsavedChangesConfirmOptions = {}): Promise<boolean> {
    const changed = this.#changed(scope);
    if (!changed.length) return Promise.resolve(true);
    const asked = this.#prompts.get(scope);
    if (asked) return asked;
    const ask = async () => {
      try {
        const answer = await adapter.confirm({
          reason,
          scope,
          message: this.#text(changed),
          watchers: changed.map(({ registration }) => registration),
        });
        if (answer === 'save') return await this.saveAll(scope);
        return (answer === true || answer === 'discard') && (await this.discardAll(scope));
      } catch {
        return false;
      }
    };
    const prompt = ask().finally(() => this.#prompts.delete(scope));
    this.#prompts.set(scope, prompt);
    return prompt;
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
  #changed(scope?: unknown) {
    return this.#entries.filter(
      (entry) => (scope === undefined || Object.is(entry.watcher.scope, scope)) && isChanged(entry),
    );
  }
  #text(entries: readonly Entry[]) {
    return entries.find(({ watcher }) => watcher.message)?.watcher.message ?? this.#message ?? this.#fallback;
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
    const changed = this.#changed();
    if (!changed.length) return;
    event.preventDefault();
    // Older browsers need the return value. All of them show their own text.
    event.returnValue = this.#text(changed);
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
