// Adapted from SDCoreJS Angular v19 at 085d4788d (components/calendar/src/calendar.component), MIT.
// What the user does with the calendar: press, sweep, drag, resize and keys. It knows the page, and not React.
import { pressDrag, watchPointer, PRESS_SLOP, type Point } from '../../../core/pointer.js';
import {
  sdCalendarDateText,
  sdCalendarMovedText,
  sdCalendarWeekdayLong,
  type SdCalendarFormats,
} from './calendar-format.js';
import {
  calendarAllows,
  runCalendarCreate,
  runCalendarMove,
  type CalendarText,
} from './calendar-pipeline.js';
import type { CalendarItem, CalendarMoving, CalendarPlaced } from './calendar-view.js';
import type {
  SdCalendarDateInput,
  SdCalendarEvent,
  SdCalendarMoveError,
  SdCalendarMoveRequest,
  SdCalendarMoveSource,
  SdCalendarOption,
  SdCalendarRange,
  SdCalendarView,
  SdCalendarVisibleRange,
  SdCalendarWorkingHours,
} from './calendar.model.js';
import {
  sdCalendarAddDays,
  sdCalendarAddMonthsKeepDay,
  sdCalendarClockText,
  sdCalendarInitialScroll,
  sdCalendarLastDayOf,
  sdCalendarMoveStep,
  sdCalendarMoveTarget,
  sdCalendarRangeKey,
  sdCalendarRangeOf,
  sdCalendarResizeEnd,
  sdCalendarShiftDate,
  sdCalendarShiftDays,
  sdCalendarSlot,
  sdCalendarSnapMove,
  sdCalendarSweep,
  sdCalendarTargetOf,
  sdCalendarVisibleDays,
  sdCalendarWeekday,
  sdCalendarWorkingRanges,
  type SdCalendarPlacement,
  type SdCalendarSpan,
  type SdCalendarTarget,
} from './calendar.utils.js';
import {
  ScheduleSession,
  isActivate,
  isMain,
  pointOf,
  scheduleStart,
  type Key,
  type Press,
  type ScheduleFacts,
  type ScheduleState,
} from './schedule-session.js';

const HOUR_HEIGHT = 48;
/** How far a finger goes sideways to change the day or the week. */
const SWIPE = 60;

/** The dashed block of a new event. */
export interface CalendarGhost extends SdCalendarSpan {
  readonly day: string;
  /** `onCreate` runs. */
  readonly pending: boolean;
  /** `creatable` refuses it. */
  readonly blocked: boolean;
}
/** Where a dragged block would go. */
export interface CalendarProposal extends SdCalendarSpan {
  readonly id: string;
  readonly day: string;
  readonly title: string;
  /** Letting go here changes nothing. */
  readonly outside: boolean;
  readonly color: string;
  readonly customColor: string | null;
}
export interface CalendarSessionState extends ScheduleState {
  readonly moving: CalendarMoving | null;
  readonly ghost: CalendarGhost | null;
  readonly proposal: CalendarProposal | null;
  /** The new end of a block while its edge is dragged. */
  readonly resize: { readonly id: string; readonly end: number } | null;
  /** The slot that the keys of the time grid are at. */
  readonly cursor: { readonly day: string; readonly minutes: number } | null;
  /** The cell of the month that Tab goes to. */
  readonly cell: string | null;
}

export interface CalendarFacts<T> extends ScheduleFacts<SdCalendarEvent<T>, SdCalendarView> {
  readonly option: SdCalendarOption<T>;
  /** What is drawn: a week that has no room is drawn as a day. */
  readonly view: SdCalendarView;
  readonly range: SdCalendarVisibleRange;
  readonly days: readonly string[];
  readonly working: SdCalendarWorkingHours | null;
  /** The time on top when the grid opens. */
  readonly opensAt: number;
  readonly placed: readonly CalendarPlaced<T>[];
  readonly onRangeChange: ((range: SdCalendarVisibleRange) => void) | undefined;
  readonly onMove: ((request: SdCalendarMoveRequest<T>) => void) | undefined;
  readonly onMoveError: ((error: SdCalendarMoveError<T>) => void) | undefined;
}

const sideways = (from: Point, to: Point) => {
  const dx = to.x - from.x;
  return Math.abs(dx) >= SWIPE && Math.abs(dx) > Math.abs(to.y - from.y) ? (dx < 0 ? 1 : -1) : 0;
};

export class CalendarSession<T> extends ScheduleSession<
  SdCalendarEvent<T>,
  SdCalendarView,
  CalendarFacts<T>,
  CalendarSessionState
> {
  #option: SdCalendarOption<T> | null = null;
  #rangeKey: string | null = null;
  /** What waits for the next render. */
  #next: 'cursor' | 'cell' | null = null;

  constructor() {
    super('SdCalendar', { ...scheduleStart(), proposal: null, resize: null, cursor: null, cell: null });
  }

  protected settle(): void {
    const next = this.#next;
    this.#next = null;
    if (next === 'cursor') this.#revealCursor();
    if (next === 'cell')
      this.host
        ?.querySelector<HTMLElement>(`[role="gridcell"][data-date="${this.state.value.cell}"]`)
        ?.focus();
  }

  protected grid(): HTMLElement | null {
    return this.region('time-grid');
  }

  // Loading.

  /** The source or the range is another one. */
  show(option: SdCalendarOption<T>, range: SdCalendarVisibleRange): void {
    const key = sdCalendarRangeKey(range);
    if (key !== this.#rangeKey) {
      this.#rangeKey = key;
      this.facts.onRangeChange?.(range);
    }
    // Another range only cancels a move.
    if (this.#option && this.#option !== option) this.abortCreate();
    this.#option = option;
    this.#load(option, range);
  }

  reload(): void {
    this.#load(this.facts.option, this.facts.range);
  }

  #load(option: SdCalendarOption<T>, { from, to, view }: SdCalendarVisibleRange): void {
    this.load(sdCalendarRangeKey({ from, to, view }), (signal) =>
      option.dataSource.onLoad({ from, to, view, signal }),
    );
  }

  // The keys of an event.

  itemKey(key: Key, item: CalendarItem<T>): void {
    if (key.ctrlKey || key.metaKey || this.selectKey(key, item.event)) return;
    if (!key.altKey || !key.key.startsWith('Arrow')) return;
    key.preventDefault();
    key.stopPropagation();
    const { placement } = item;
    const { step } = this.facts;
    if (key.key === 'ArrowLeft' || key.key === 'ArrowRight') {
      const days = this.forward(key.key) ? 1 : -1;
      void this.#move(item.key, sdCalendarShiftDays(placement, days), 'keyboard', true);
      return;
    }
    if (!placement.inGrid) return;
    const delta = sdCalendarMoveStep(step) * (key.key === 'ArrowDown' ? 1 : -1);
    if (key.shiftKey) {
      const endMinutes = sdCalendarResizeEnd(placement.startMinutes, placement.endMinutes, delta, step);
      void this.#move(item.key, { ...sdCalendarTargetOf(placement), endMinutes }, 'resize', true);
    } else {
      const { startDay } = placement;
      void this.#move(item.key, this.#slide(placement, startDay, delta), 'keyboard', true);
    }
  }

  /** The same length on `day`, moved by `delta` minutes. */
  #slide(placement: SdCalendarPlacement, day: string, delta: number): SdCalendarTarget {
    const length = placement.endMinutes - placement.startMinutes;
    const start = sdCalendarSnapMove(
      placement.startMinutes,
      delta,
      length,
      sdCalendarMoveStep(this.facts.step),
    );
    return { allDay: false, startDay: day, startMinutes: start, endDay: day, endMinutes: start + length };
  }

  // Creating.

  /** A press on the time grid, outside the events. */
  pressGrid(press: Press, canCreate: boolean): void {
    if (!isMain(press) || !(press.target instanceof Element)) return;
    const column = press.target.closest<HTMLElement>('[data-day-column]');
    if (!column || press.target.closest('[data-event-id]')) return;
    const day = column.dataset.date!;
    const touch = press.pointerType === 'touch';
    const from = pointOf(press);
    const minutes = (y: number) => {
      const box = column.getBoundingClientRect();
      return Math.min(1439, Math.max(0, ((y - box.top) / this.#hourHeight()) * 60));
    };
    const anchor = minutes(from.y);
    let moved = false;
    let swept: SdCalendarSpan | null = null;
    this.release();
    this.release = watchPointer(press, {
      move: (event) => {
        const to = pointOf(event);
        if (!moved && Math.hypot(to.x - from.x, to.y - from.y) < PRESS_SLOP) return;
        moved = true;
        // A finger scrolls instead.
        if (touch || !canCreate || this.operation.busy || this.isOut(day)) return;
        swept = sdCalendarSweep(anchor, minutes(to.y), this.facts.step);
        const blocked = !calendarAllows(this.facts.option.create?.creatable, this.#rangeOf(day, swept));
        this.set({ ghost: { ...swept, day, pending: false, blocked } });
      },
      up: (event) => {
        const direction = sideways(from, pointOf(event));
        if (touch && direction && this.facts.view === 'day') {
          this.goTo(sdCalendarAddDays(this.facts.input.date, direction));
          return;
        }
        if (!this.operation.busy) this.set({ ghost: null });
        if (moved && touch) return;
        this.facts.setSelected(null);
        if (!canCreate) return;
        if (!moved) void this.#create(day, sdCalendarSlot(anchor, this.facts.step));
        else if (swept) void this.#create(day, swept);
        else if (this.isOut(day)) this.sayOut();
      },
      cancel: () => {
        if (!this.operation.busy) this.set({ ghost: null });
      },
    });
  }

  #rangeOf(day: string, { start, end }: SdCalendarSpan): SdCalendarRange {
    const { clock, transform } = this.facts;
    const target = { allDay: false, startDay: day, startMinutes: start, endDay: day, endMinutes: end };
    return sdCalendarRangeOf(target, clock, transform);
  }

  async #create(day: string, span: SdCalendarSpan): Promise<void> {
    const { option, locked } = this.facts;
    const { create } = option;
    if (!create || locked || this.operation.busy) return;
    if (this.isOut(day)) return this.sayOut();
    const range = this.#rangeOf(day, span);
    if (!calendarAllows(create.creatable, range)) return;
    await runCalendarCreate<SdCalendarRange, SdCalendarEvent<T>>(this.pipeline, {
      args: range,
      onCreate: create.onCreate,
      show: (waiting) =>
        this.set({ ghost: waiting ? { ...span, day, pending: true, blocked: false } : null }),
      accept: (event) => {
        this.loader.update((items) => [...items, event]);
        this.facts.setSelected(event.id);
      },
    });
  }

  // Moving.

  move(
    id: string,
    to: { start: SdCalendarDateInput; end?: SdCalendarDateInput | null; allDay?: boolean },
    source: SdCalendarMoveSource,
  ): Promise<boolean> {
    const found = this.facts.placed.find(({ event }) => event.id === id);
    const target = found && sdCalendarMoveTarget(found.placement, to, !!found.event.allDay, this.facts.clock);
    return target ? this.#move(id, target, source, false) : Promise.resolve(false);
  }

  async #move(id: string, target: SdCalendarTarget, source: SdCalendarMoveSource, keyboard: boolean) {
    const { option, locked, placed, clock, transform } = this.facts;
    const { move } = option;
    if (!move || locked || this.operation.busy) return false;
    const found = placed.find((item) => item.event.id === id);
    if (!found || !calendarAllows(move.movable, found.event)) return false;
    const { event } = found;
    const from = sdCalendarRangeOf(found.placement, clock, transform);
    const to = sdCalendarRangeOf(target, clock, transform);
    if (from.start === to.start && from.end === to.end && from.allDay === to.allDay) return false;
    if (this.isOut(target.startDay) || this.isOut(sdCalendarLastDayOf(target))) {
      this.sayOut();
      return false;
    }
    return runCalendarMove<SdCalendarMoveRequest<T>>(this.pipeline, {
      id,
      title: event.title,
      recurring: !!event.occurrence,
      source,
      keyboard,
      allowed: () => calendarAllows(move.movable, event),
      request: (scope, signal) => ({ event, from, to, source, scope, signal }),
      onMove: move.onMove,
      show: (saving) => this.set({ moving: saving === null ? null : { id, target, saving } }),
      accept: (request) => {
        const { range, formats, t } = this.facts;
        const moved: SdCalendarEvent<T> = { ...event, ...to };
        this.loader.update((items) => items.map((item) => (item.id === id ? moved : item)));
        if (target.startDay < range.from || target.startDay > range.to) this.facts.setDate(target.startDay);
        this.facts.onMove?.(request);
        return sdCalendarMovedText(event.title, target, from, to, source, formats, t);
      },
      refuse: (request, outcome) =>
        this.facts.onMoveError?.(
          outcome.kind === 'error'
            ? { request, reason: 'error', error: outcome.error }
            : { request, reason: 'rejected' },
        ),
    });
  }

  /** A press on a block that can be moved. */
  pressItem(press: Press, item: CalendarItem<T>): void {
    if (!isMain(press) || !item.movable) return;
    const { placement, key: id, event, color, customColor } = item;
    const { title } = event;
    let from: Point;
    let at: Point;
    let scrolled = 0;
    let columns: readonly { day: string; left: number; right: number }[] = [];
    const place = () => {
      const grid = this.grid()?.getBoundingClientRect();
      const inside =
        !!grid && at.x >= grid.left && at.x <= grid.right && at.y >= grid.top && at.y <= grid.bottom;
      const under =
        columns.find(({ left, right }) => at.x >= left && at.x < right) ??
        // Past an end, the day at that end.
        [...columns].sort((a, b) => Math.abs(a.left - at.x) - Math.abs(b.left - at.x))[0];
      const y = at.y - from.y + (this.scroller()?.scrollTop ?? 0) - scrolled;
      const target = this.#slide(placement, under?.day ?? placement.startDay, (y / this.#hourHeight()) * 60);
      const span = { day: target.startDay, start: target.startMinutes, end: target.endMinutes };
      this.set({ proposal: { id, title, color, customColor, outside: !inside, ...span } });
    };
    const scroll = () => {
      const scroller = this.scroller();
      const area = scroller?.getBoundingClientRect() ?? null;
      this.edge.update(scroller, area, at, { x: false, y: true }, () => {
        place();
        scroll();
      });
    };
    this.release();
    const cancel = pressDrag(press, {
      start: (point, touch) => {
        // Something else may have locked the calendar while the finger rested.
        if (this.facts.locked) return false;
        from = at = point;
        scrolled = this.scroller()?.scrollTop ?? 0;
        columns = [...(this.grid()?.querySelectorAll<HTMLElement>('[data-day-column]') ?? [])].map(
          (column) => {
            const { left, right } = column.getBoundingClientRect();
            return { day: column.dataset.date!, left, right };
          },
        );
        this.dismiss();
        place();
        if (touch) navigator.vibrate?.(10);
        return true;
      },
      move: (point) => {
        at = point;
        place();
        scroll();
      },
      end: (dropped) => {
        const { proposal } = this.state.value;
        this.edge.stop();
        this.set({ proposal: null });
        if (!dropped || !proposal || proposal.outside) return;
        const { day, start, end } = proposal;
        const target = { allDay: false, startDay: day, startMinutes: start, endDay: day, endMinutes: end };
        void this.#move(id, target, 'drag', false);
      },
    });
    this.release = () => {
      cancel();
      this.edge.stop();
      if (this.state.value.proposal) this.set({ proposal: null });
    };
  }

  /** A press on the bottom edge of a block. */
  pressEdge(press: Press, item: CalendarItem<T>): void {
    if (!isMain(press) || !item.movable) return;
    const { placement, key: id } = item;
    let end: number | null = null;
    this.release();
    this.dismiss();
    this.release = watchPointer(press, {
      move: ({ clientY }) => {
        const delta = ((clientY - press.clientY) / this.#hourHeight()) * 60;
        end = sdCalendarResizeEnd(placement.startMinutes, placement.endMinutes, delta, this.facts.step);
        this.set({ resize: { id, end } });
      },
      up: () => {
        this.set({ resize: null });
        if (end !== null)
          void this.#move(id, { ...sdCalendarTargetOf(placement), endMinutes: end }, 'resize', false);
      },
      cancel: () => this.set({ resize: null }),
    });
  }

  /** A finger over the days of a week changes the week. */
  pressStrip(press: Press): void {
    const from = pointOf(press);
    this.release();
    this.release = watchPointer(press, {
      up: (event) => {
        const direction = sideways(from, pointOf(event));
        if (direction) this.goTo(sdCalendarAddDays(this.facts.input.date, 7 * direction));
      },
    });
  }

  // The keys of the time grid.

  #firstSlot(): { day: string; minutes: number } {
    const { days, input, working, step } = this.facts;
    const day = days.includes(input.date) ? input.date : days[0]!;
    const start = sdCalendarWorkingRanges(working, sdCalendarWeekday(day))?.[0]?.start ?? 480;
    return { day, minutes: sdCalendarSlot(start, step).start };
  }

  focusGrid(): void {
    const { cursor } = this.state.value;
    if (!cursor || !this.facts.days.includes(cursor.day)) this.set({ cursor: this.#firstSlot() });
  }

  gridKey(key: Key): void {
    if (key.altKey || key.ctrlKey || key.metaKey) return;
    const cursor = this.state.value.cursor ?? this.#firstSlot();
    const { step, working, view } = this.facts;
    const later = key.key === 'ArrowDown' || key.key === 'PageDown';
    let next: { day: string; minutes: number };
    switch (key.key) {
      case 'ArrowUp':
      case 'ArrowDown': {
        const minutes = cursor.minutes + (later ? step : -step);
        next = { day: cursor.day, minutes: Math.min(1440 - step, Math.max(0, minutes)) };
        break;
      }
      case 'ArrowLeft':
      case 'ArrowRight':
        next = { day: this.#neighbour(cursor.day, this.forward(key.key) ? 1 : -1), minutes: cursor.minutes };
        break;
      case 'Home':
      case 'End': {
        const spans = sdCalendarWorkingRanges(working, sdCalendarWeekday(cursor.day)) ?? [];
        const minutes = key.key === 'Home' ? (spans[0]?.start ?? 0) : (spans.at(-1)?.end ?? 1440) - step;
        next = { day: cursor.day, minutes: sdCalendarSlot(minutes, step).start };
        break;
      }
      case 'PageUp':
      case 'PageDown': {
        const direction = later ? 1 : -1;
        const days = this.facts.canShift(direction) ? direction * (view === 'week' ? 7 : 1) : 0;
        this.shift(direction);
        next = { day: sdCalendarAddDays(cursor.day, days), minutes: cursor.minutes };
        break;
      }
      case 't':
      case 'T':
        next = { day: this.today(), minutes: cursor.minutes };
        break;
      case 'Enter':
      case ' ':
        key.preventDefault();
        void this.#create(cursor.day, { start: cursor.minutes, end: Math.min(1440, cursor.minutes + step) });
        return;
      default:
        return;
    }
    key.preventDefault();
    this.set({ cursor: next });
    // Where the cursor is says more than the title of the range.
    this.titleNext = false;
    this.announcer.announce(this.slotLabel(next));
    this.#after('cursor');
  }

  slotLabel({ day, minutes }: { day: string; minutes: number }): string {
    const { t, formats } = this.facts;
    return calendarSlotLabel(t, formats, day, minutes);
  }

  /** The day next to `day`, also when that is in another range. */
  #neighbour(day: string, direction: 1 | -1): string {
    const { days, input } = this.facts;
    const next = days[days.indexOf(day) + direction];
    if (next) return next;
    if (!this.facts.canShift(direction)) return day;
    const shifted = sdCalendarVisibleDays({ ...input, date: sdCalendarShiftDate(input, direction) });
    this.shift(direction);
    return shifted.at(direction > 0 ? 0 : -1)!;
  }

  #revealCursor(): void {
    const scroller = this.scroller();
    const { cursor } = this.state.value;
    if (!scroller || !cursor) return;
    const hour = this.#hourHeight();
    const head = scroller.querySelector<HTMLElement>('[data-head]')?.offsetHeight ?? 0;
    const top = (cursor.minutes / 60) * hour;
    const bottom = head + top + (this.facts.step / 60) * hour;
    if (top < scroller.scrollTop) scroller.scrollTop = top;
    else if (bottom > scroller.scrollTop + scroller.clientHeight)
      scroller.scrollTop = bottom - scroller.clientHeight;
  }

  /** The working day comes to the top when the time grid opens. */
  scrollToStart(): void {
    const scroller = this.scroller();
    if (scroller) scroller.scrollTop = sdCalendarInitialScroll(this.facts.opensAt, this.#hourHeight());
  }

  // The keys of the month.

  cellKey(key: Key, day: string, week: readonly string[]): void {
    if (key.altKey || key.ctrlKey || key.metaKey) return;
    if (isActivate(key)) {
      key.preventDefault();
      this.goTo(day, 'day');
      return;
    }
    const months = key.shiftKey ? 12 : 1;
    const targets: Partial<Record<string, () => string>> = {
      ArrowLeft: () => sdCalendarAddDays(day, this.forward('ArrowLeft') ? 1 : -1),
      ArrowRight: () => sdCalendarAddDays(day, this.forward('ArrowRight') ? 1 : -1),
      ArrowUp: () => sdCalendarAddDays(day, -7),
      ArrowDown: () => sdCalendarAddDays(day, 7),
      Home: () => week[0]!,
      End: () => week.at(-1)!,
      PageUp: () => sdCalendarAddMonthsKeepDay(day, -months),
      PageDown: () => sdCalendarAddMonthsKeepDay(day, months),
    };
    let next = targets[key.key]?.();
    if (!next) return;
    key.preventDefault();
    const { input, days } = this.facts;
    // Over days that are not shown.
    while (input.hideWeekends && [0, 6].includes(sdCalendarWeekday(next)))
      next = sdCalendarAddDays(next, next > day ? 1 : -1);
    this.set({ cell: next });
    if (!days.includes(next)) this.facts.setDate(next);
    this.#after('cell');
  }

  // The page.

  #after(what: 'cursor' | 'cell'): void {
    this.#next = what;
    this.renderAgain();
  }

  /** As drawn, so a style of the application counts. */
  #hourHeight(): number {
    return (this.grid()?.getBoundingClientRect().height ?? 0) / 24 || HOUR_HEIGHT;
  }
}

/** How a slot is read out. */
export function calendarSlotLabel(t: CalendarText, formats: SdCalendarFormats, day: string, minutes: number) {
  return t('core.component.calendar.slot-label', {
    weekday: sdCalendarWeekdayLong(formats, day),
    date: sdCalendarDateText(formats, day, false),
    time: sdCalendarClockText(minutes),
  });
}
