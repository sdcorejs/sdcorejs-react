// Adapted from SDCoreJS Angular v19 at 085d4788d (components/calendar/src/calendar-move, calendar-loader), MIT.
// Loading, creating and moving, without anything of the layout. The scheduler uses the same parts.
import type { I18nKey } from '../../../i18n/index.js';
import { ValueChannel } from '../../../services/subscription.js';
import type { SdCalendarMoveScope, SdCalendarMoveSource, SdCalendarState } from './calendar.model.js';

export type CalendarText = (key: I18nKey, params?: Record<string, string | number>) => string;

/** `loading`: the first load or another range, without items. `reloading`: the same range, and the items stay. */
export type CalendarLoadPhase = 'idle' | 'loading' | 'reloading' | 'error';
export interface CalendarLoad<T> {
  readonly items: readonly T[];
  readonly phase: CalendarLoadPhase;
  /** Later loads show a line on top, and no skeleton. */
  readonly everLoaded: boolean;
}

/** The items of one data source. A new load cancels the one that runs. */
export class CalendarLoader<T> {
  readonly state = new ValueChannel<CalendarLoad<T>>({ items: [], phase: 'idle', everLoaded: false });
  #controller: AbortController | null = null;
  #key: string | null = null;

  /** Another `key` clears the items first. A late answer of a cancelled load is dropped. */
  async load(
    key: string,
    call: (signal: AbortSignal) => readonly T[] | Promise<readonly T[]>,
    onError: (error: unknown) => void,
  ): Promise<void> {
    const keep = key === this.#key;
    this.#controller?.abort();
    const controller = new AbortController();
    this.#controller = controller;
    this.#key = key;
    const { items: old, everLoaded } = this.state.value;
    this.#set({ items: keep ? old : [], phase: keep && everLoaded ? 'reloading' : 'loading' });
    let items: readonly T[];
    try {
      items = await call(controller.signal);
    } catch (error) {
      if (this.#controller !== controller) return;
      this.#controller = null;
      this.#set({ items: [], phase: 'error' });
      onError(error);
      return;
    }
    if (this.#controller !== controller) return;
    this.#controller = null;
    this.#set({ items: Array.isArray(items) ? items : [], everLoaded: true, phase: 'idle' });
  }

  /** The items after an accepted change. */
  update(change: (items: readonly T[]) => readonly T[]): void {
    this.#set({ items: change(this.state.value.items) });
  }

  abort(): void {
    this.#controller?.abort();
    this.#controller = null;
  }

  /** There is nothing to load. */
  clear(): void {
    this.abort();
    this.#key = null;
    this.#set({ items: [], phase: 'idle' });
  }

  #set(change: Partial<CalendarLoad<T>>): void {
    this.state.next({ ...this.state.value, ...change });
  }
}

/** Whether a flag or a function of the application allows it. Without one it does. */
export function calendarAllows<C>(state: SdCalendarState<C> | undefined, context: C): boolean {
  return typeof state === 'function' ? state(context) : (state ?? true);
}

/** What one `onMove` ended with. `aborted`: the request was cancelled before it answered. */
export type CalendarMoveOutcome =
  | { readonly kind: 'accepted' | 'rejected' | 'cancelled' | 'aborted' }
  | { readonly kind: 'error'; readonly error: unknown };

type Answer = boolean | 'cancel' | void;
type OnMove<R> = (request: R) => Answer | Promise<Answer>;

export async function callCalendarMove<R extends { readonly signal: AbortSignal }>(
  onMove: OnMove<R>,
  request: R,
): Promise<CalendarMoveOutcome> {
  let answer: Answer;
  try {
    answer = await onMove(request);
  } catch (error) {
    return request.signal.aborted ? { kind: 'aborted' } : { kind: 'error', error };
  }
  // The range, the option or a lock changed meanwhile. The answer is for something that is gone.
  if (request.signal.aborted) return { kind: 'aborted' };
  if (answer === 'cancel') return { kind: 'cancelled' };
  return { kind: answer === false ? 'rejected' : 'accepted' };
}

/** One create or move at a time. A second one is refused until the first ends. */
export class CalendarOperation {
  #current: { readonly kind: 'create' | 'move'; readonly controller: AbortController } | null = null;

  get busy(): boolean {
    return this.#current !== null;
  }

  begin(kind: 'create' | 'move'): AbortSignal | null {
    if (this.#current) return null;
    const controller = new AbortController();
    this.#current = { kind, controller };
    return controller.signal;
  }

  /** An old signal ends nothing. */
  end(signal: AbortSignal): void {
    if (this.#current?.controller.signal === signal) this.#current = null;
  }

  /** Whether there was something to cancel. */
  abort(kind?: 'create' | 'move'): boolean {
    const current = this.#current;
    if (!current || (kind && current.kind !== kind)) return false;
    this.#current = null;
    current.controller.abort();
    return true;
  }
}

/** The text of the one live region. */
export class CalendarAnnouncer {
  readonly text = new ValueChannel('');

  /** The same text again gets a space at its end, so that it is read again. */
  announce(message: string): void {
    this.text.next(this.text.value === message ? message + '\xa0' : message);
  }
}

interface ScopeQuestion {
  readonly title: string;
  readonly answer: (scope: SdCalendarMoveScope | null) => void;
}
/** Asks which occurrences of a series a move is for. */
export class CalendarScopeQuestion {
  readonly asking = new ValueChannel<ScopeQuestion | null>(null);

  /** `null` is Cancel, also when `signal` is aborted. */
  ask(title: string, signal: AbortSignal): Promise<SdCalendarMoveScope | null> {
    return new Promise((answer) => {
      const question = { title, answer };
      this.asking.next(question);
      // An old signal does not close a newer question.
      signal.addEventListener('abort', () => this.asking.value === question && this.answer(null), {
        once: true,
      });
    });
  }

  answer(scope: SdCalendarMoveScope | null): void {
    const question = this.asking.value;
    if (!question) return;
    this.asking.next(null);
    question.answer(scope);
  }
}

/** Whether the user went somewhere else while a move waited. */
interface FocusWatch {
  readonly left: () => boolean;
  readonly stop: () => void;
}
const isElsewhere = (element: Element | null) => element !== null && element !== document.body;

/** Gives the focus back to an item after a move, once it is on the page. That may take another load. */
export class CalendarFocus {
  #host: HTMLElement | null = null;
  #target: string | null = null;
  readonly #find: (id: string) => string;
  readonly #inside: string | undefined;

  /** `find` is the selector of an item, and `inside` of the element in it that takes the focus. */
  constructor(find: (id: string) => string, inside?: string) {
    this.#find = find;
    this.#inside = inside;
  }

  attach(host: HTMLElement | null): void {
    this.#host = host;
  }

  #isQuestion(element: Element): boolean {
    return !!element.closest('[role="alertdialog"]') && !!this.#host?.contains(element);
  }

  watch(origin: Element | null): FocusWatch {
    let left = false;
    const listen = ({ target }: FocusEvent) => {
      if (!(target instanceof Element) || target === origin || target === document.body) return;
      if (!this.#isQuestion(target)) left = true;
    };
    document.addEventListener('focusin', listen, true);
    return { left: () => left, stop: () => document.removeEventListener('focusin', listen, true) };
  }

  holds(id: string): boolean {
    const active = document.activeElement;
    return !!active && !!this.#host?.contains(active) && !!active.closest(this.#find(id));
  }

  /** `origin` had the focus at the start. A focus that is somewhere else now stays there. */
  restore(id: string, origin: Element | null, watch: FocusWatch): void {
    const active = document.activeElement;
    if (watch.left()) return;
    if (active && isElsewhere(active) && active !== origin && !this.#isQuestion(active)) return;
    this.#target = id;
  }

  /** After each render. */
  settle(): void {
    if (this.#target === null) return;
    const item = this.#host?.querySelector<HTMLElement>(this.#find(this.#target));
    const element = this.#inside ? item?.querySelector<HTMLElement>(this.#inside) : item;
    const active = document.activeElement;
    if (!element) {
      // Nobody waits any more for an item that comes with a later load.
      if (active && isElsewhere(active) && !this.#isQuestion(active)) this.#target = null;
      return;
    }
    this.#target = null;
    element.focus();
  }
}

/** What went wrong last, and with which item. `id` is `null` for a new one. */
export interface CalendarFailure {
  readonly id: string | null;
  readonly message: string;
}
/** What a create or a move needs around it. */
export interface CalendarPipeline {
  readonly operation: CalendarOperation;
  readonly announcer: CalendarAnnouncer;
  readonly question: CalendarScopeQuestion;
  readonly focus: CalendarFocus;
  readonly t: CalendarText;
  readonly fail: (failure: CalendarFailure | null) => void;
  readonly reload: () => void;
}

export interface CalendarMovePlan<R extends { readonly signal: AbortSignal }> {
  readonly id: string;
  readonly title: string;
  /** One occurrence of a series. Except for `move()`, the user picks the occurrences first. */
  readonly recurring: boolean;
  readonly source: SdCalendarMoveSource;
  /** Started with the keyboard, so the item gets the focus back. */
  readonly keyboard: boolean;
  /** Asked again right before `onMove`. */
  readonly allowed: () => boolean;
  readonly request: (scope: SdCalendarMoveScope | null, signal: AbortSignal) => R;
  readonly onMove: OnMove<R>;
  /** Draws the item where it goes: `false` while the user is asked, `true` while `onMove` runs, `null` for no more. */
  readonly show: (saving: boolean | null) => void;
  /** Changes the data and says what to read out. */
  readonly accept: (request: R) => string;
  readonly refuse: (request: R, outcome: { kind: 'rejected' } | { kind: 'error'; error: unknown }) => void;
}

/** Moves an item once the application accepts it. Answers whether it did. */
export async function runCalendarMove<R extends { readonly signal: AbortSignal }>(
  { operation, announcer, question, focus, t, fail, reload }: CalendarPipeline,
  plan: CalendarMovePlan<R>,
): Promise<boolean> {
  const signal = operation.begin('move');
  if (!signal) return false;
  let restore = plan.keyboard || focus.holds(plan.id);
  const origin = restore ? document.activeElement : null;
  const watch = focus.watch(origin);
  const giveBack = () => {
    if (restore) focus.restore(plan.id, origin, watch);
  };
  try {
    let scope: SdCalendarMoveScope | null = plan.recurring ? 'this' : null;
    if (plan.recurring && plan.source !== 'api') {
      // The question takes the focus, so it goes back to the item after a drag as well.
      restore = true;
      plan.show(false);
      scope = await question.ask(plan.title, signal);
      if (signal.aborted) return false;
      if (scope === null) {
        operation.end(signal);
        giveBack();
        plan.show(null);
        announcer.announce(t('core.component.calendar.cancelled'));
        return false;
      }
    }
    if (!plan.allowed()) {
      operation.end(signal);
      giveBack();
      plan.show(null);
      return false;
    }
    const request = Object.freeze(plan.request(scope, signal));
    fail(null);
    plan.show(true);
    announcer.announce(t('core.component.calendar.pending', { title: plan.title }));
    const outcome = await callCalendarMove(plan.onMove, request);
    if (outcome.kind === 'aborted') return false;
    operation.end(signal);
    giveBack();
    if (outcome.kind === 'accepted') {
      announcer.announce(plan.accept(request));
      plan.show(null);
      if (scope === 'following' || scope === 'all') reload();
      return true;
    }
    plan.show(null);
    if (outcome.kind === 'cancelled') {
      announcer.announce(t('core.component.calendar.cancelled'));
      return false;
    }
    const message = t(
      outcome.kind === 'error' ? 'core.component.calendar.error' : 'core.component.calendar.rejected',
    );
    fail({ id: plan.id, message });
    announcer.announce(message);
    plan.refuse(request, outcome.kind === 'error' ? outcome : { kind: 'rejected' });
    return false;
  } finally {
    watch.stop();
  }
}

export interface CalendarCreatePlan<A extends object, E> {
  readonly args: A;
  readonly onCreate: (args: A & { readonly signal: AbortSignal }) => E | void | Promise<E | void>;
  /** Draws the new item with a dashed line while `onCreate` runs. */
  readonly show: (waiting: boolean) => void;
  readonly accept: (created: E) => void;
}

/** Hands the span to the application, which makes the item. */
export async function runCalendarCreate<A extends object, E>(
  { operation, announcer, t, fail }: CalendarPipeline,
  plan: CalendarCreatePlan<A, E>,
): Promise<void> {
  const signal = operation.begin('create');
  if (!signal) return;
  fail(null);
  plan.show(true);
  let created: E | void;
  try {
    created = await plan.onCreate({ ...plan.args, signal });
  } catch {
    if (signal.aborted) return;
    operation.end(signal);
    plan.show(false);
    const message = t('core.component.calendar.create-error');
    fail({ id: null, message });
    announcer.announce(message);
    return;
  }
  if (signal.aborted) return;
  operation.end(signal);
  plan.show(false);
  if (created) plan.accept(created);
}
