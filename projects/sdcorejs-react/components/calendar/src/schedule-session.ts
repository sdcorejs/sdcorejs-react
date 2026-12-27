// Adapted from SDCoreJS Angular v19 at 085d4788d (components/calendar/src/calendar.component), MIT.
// What the calendar and the scheduler do in the same way: loading, going to a day, selecting, and waiting for the
// application while an event is created or moved. It knows the page, and not React.
import type { Point } from '../../../core/pointer.js';
import type { SdTemporalValueTransform } from '../../../forms/models/index.js';
import { ValueChannel } from '../../../services/subscription.js';
import { SdCalendarEdgeScroller } from './calendar-edge-scroll.js';
import type { SdCalendarFormats } from './calendar-format.js';
import {
  CalendarAnnouncer,
  CalendarFocus,
  CalendarLoader,
  CalendarOperation,
  CalendarScopeQuestion,
  type CalendarFailure,
  type CalendarPipeline,
  type CalendarText,
} from './calendar-pipeline.js';
import {
  sdCalendarCarrierDay,
  sdCalendarCssEscape,
  sdCalendarOutOfRange,
  sdCalendarSelectionGone,
  sdCalendarShiftDate,
  type SdCalendarClock,
  type SdCalendarRangeInput,
} from './calendar.utils.js';

/** What the component shows now, and how it tells the application. */
export interface ScheduleFacts<E, V> {
  readonly clock: SdCalendarClock;
  readonly formats: SdCalendarFormats;
  readonly t: CalendarText;
  readonly transform: SdTemporalValueTransform | undefined;
  readonly input: SdCalendarRangeInput;
  readonly title: string;
  readonly minDay: string | null;
  readonly maxDay: string | null;
  readonly step: number;
  /** Nothing can be created or moved. */
  readonly locked: boolean;
  readonly disabled: boolean;
  /** Whether the days before or after the ones on screen are not all outside the bounds. */
  readonly canShift: (direction: 1 | -1) => boolean;
  readonly setDate: (day: string) => void;
  readonly setView: (view: V) => void;
  readonly setSelected: (id: string | null) => void;
  readonly onSelect: ((event: E) => void) | undefined;
  readonly onLoadError: ((error: unknown) => void) | undefined;
}

export interface ScheduleState {
  /** A move that waits. */
  readonly moving: object | null;
  /** The dashed block of a new event. */
  readonly ghost: object | null;
  readonly failure: CalendarFailure | null;
  /** When the component last read the clock. */
  readonly now: number;
  /** Counts up for another render, when something has to follow it. */
  readonly turn: number;
}
export const scheduleStart = () =>
  ({ moving: null, ghost: null, failure: null, now: Date.now(), turn: 0 }) satisfies ScheduleState;

/** The fields of a React or a browser event that a session reads. */
export type Press = Pick<PointerEvent, 'pointerId' | 'pointerType' | 'clientX' | 'clientY'> & {
  readonly isPrimary: boolean;
  readonly button: number;
  readonly target: EventTarget;
};
export interface Key {
  readonly key: string;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  preventDefault(): void;
  stopPropagation(): void;
}
export const isMain = (press: Press) => press.isPrimary && press.button === 0;
export const isActivate = ({ key }: Key) => key === 'Enter' || key === ' ';
export const pointOf = ({ clientX: x, clientY: y }: Pick<PointerEvent, 'clientX' | 'clientY'>): Point => ({
  x,
  y,
});

export abstract class ScheduleSession<
  E extends { readonly id: string },
  V,
  F extends ScheduleFacts<E, V>,
  S extends ScheduleState,
> {
  readonly loader = new CalendarLoader<E>();
  readonly announcer = new CalendarAnnouncer();
  readonly question = new CalendarScopeQuestion();
  readonly state: ValueChannel<S>;
  protected readonly operation = new CalendarOperation();
  protected readonly focus = new CalendarFocus(
    (id) => `[data-event-id="${sdCalendarCssEscape(id)}"][tabindex]`,
  );
  protected readonly edge = new SdCalendarEdgeScroller();
  protected facts!: F;
  protected host: HTMLElement | null = null;
  /** Ends the press, the drag or the resize that runs. */
  protected release: () => void = () => undefined;
  /** The title is read out after the next render, once it names the new days. */
  protected titleNext = false;
  readonly #name: string;
  readonly #warned = new Set<string>();

  constructor(name: string, start: S) {
    this.#name = name;
    this.state = new ValueChannel(start);
  }

  /** After each render, with what it shows. */
  connect(facts: F, host: HTMLElement | null): void {
    this.facts = facts;
    this.host = host;
    this.focus.attach(host);
    if (this.titleNext) {
      this.titleNext = false;
      this.announcer.announce(facts.title);
    }
    this.settle();
    this.focus.settle();
  }
  /** What had to wait for this render. */
  protected abstract settle(): void;

  /** The component goes away. */
  stop(): void {
    this.release();
    this.loader.abort();
    this.operation.abort();
    this.question.answer(null);
  }

  protected set(change: Partial<S>): void {
    this.state.next({ ...this.state.value, ...change });
  }
  #setOwn(change: Partial<ScheduleState>): void {
    this.set(change as Partial<S>);
  }
  protected renderAgain(): void {
    this.#setOwn({ turn: this.state.value.turn + 1 });
  }

  // Loading.

  abstract reload(): void;

  /** Cancels a move that waits, and asks the data source again. */
  protected load(key: string, call: (signal: AbortSignal) => readonly E[] | Promise<readonly E[]>): void {
    this.abortMove();
    this.tick();
    void this.loader.load(key, call, (error) => {
      this.announcer.announce(this.facts.t('core.component.calendar.load-error'));
      this.facts.onLoadError?.(error);
    });
  }

  tick(): void {
    this.#setOwn({ now: Date.now() });
  }

  abortMove(): void {
    if (!this.operation.abort('move')) return;
    this.#setOwn({ moving: null });
    this.question.answer(null);
  }

  /** Another source also cancels a create that waits. */
  protected abortCreate(): void {
    if (this.operation.abort('create')) this.#setOwn({ ghost: null });
  }

  dismiss(): void {
    this.#setOwn({ failure: null });
  }

  /** The selected event may be gone, which is only known once a load ended. */
  checkSelected(id: string | null): void {
    const { items, phase, everLoaded } = this.loader.state.value;
    if (everLoaded && sdCalendarSelectionGone(id, phase, items)) this.facts.setSelected(null);
  }

  /** Once for each text. */
  warn(message: string): void {
    if (this.#warned.has(message)) return;
    this.#warned.add(message);
    console.warn(`[${this.#name}] ${message}`);
  }

  // Going somewhere.

  #sayTitle(): void {
    this.titleNext = true;
    this.renderAgain();
  }

  goTo(day: string, view?: V): void {
    this.facts.setDate(day);
    if (view !== undefined) this.facts.setView(view);
    this.#sayTitle();
  }

  pickView(view: V): void {
    this.facts.setView(view);
    this.#sayTitle();
  }

  /** Reads the clock again, and answers the day it went to. */
  today(): string {
    const day = sdCalendarCarrierDay(this.facts.clock.now());
    this.tick();
    this.goTo(day);
    return day;
  }

  shift(direction: 1 | -1): void {
    if (this.facts.canShift(direction)) this.goTo(sdCalendarShiftDate(this.facts.input, direction));
  }

  // Selecting.

  select(event: E): void {
    if (this.facts.disabled) return;
    this.facts.setSelected(event.id);
    this.facts.onSelect?.(event);
  }

  /** The keys that select an event and leave it. Answers whether it was one of them. */
  protected selectKey(key: Key, event: E): boolean {
    if (isActivate(key)) this.select(event);
    else if (key.key === 'Escape') {
      this.facts.setSelected(null);
      this.grid()?.focus();
    } else return false;
    key.preventDefault();
    key.stopPropagation();
    return true;
  }

  // Changing.

  protected get pipeline(): CalendarPipeline {
    return {
      operation: this.operation,
      announcer: this.announcer,
      question: this.question,
      focus: this.focus,
      t: this.facts.t,
      fail: (failure) => this.#setOwn({ failure }),
      reload: () => this.reload(),
    };
  }

  protected isOut(day: string): boolean {
    return sdCalendarOutOfRange(day, this.facts.minDay, this.facts.maxDay);
  }

  protected sayOut(): void {
    this.announcer.announce(this.facts.t('core.component.calendar.out-of-range'));
  }

  // The page.

  protected get rtl(): boolean {
    return !!this.host && getComputedStyle(this.host).direction === 'rtl';
  }

  /** Whether an arrow key goes to later days, which depends on the direction of the text. */
  protected forward(key: string): boolean {
    return (key === 'ArrowRight') !== this.rtl;
  }

  protected region(name: string): HTMLElement | null {
    return this.host?.querySelector<HTMLElement>(`[data-region="${name}"]`) ?? null;
  }

  protected scroller(): HTMLElement | null {
    return this.region('scroller');
  }

  /** What takes the focus back from an event. */
  protected abstract grid(): HTMLElement | null;
}
