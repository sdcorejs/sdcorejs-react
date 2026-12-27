// Adapted from SDCoreJS Angular v19 at 085d4788d (components/scheduler/src/scheduler.component), MIT.
// What the user does with the scheduler: press, sweep, drag, resize and keys. It knows the page, and not React.
import { pressDrag, watchPointer, PRESS_SLOP, type Point } from '../../../core/pointer.js';
import {
  sdCalendarDateText,
  sdCalendarMovedText,
  sdCalendarWeekdayLong,
} from '../../calendar/src/calendar-format.js';
import { calendarAllows, runCalendarCreate, runCalendarMove } from '../../calendar/src/calendar-pipeline.js';
import type {
  SdCalendarDateInput,
  SdCalendarMoveSource,
  SdCalendarWorkingHours,
} from '../../calendar/src/calendar.model.js';
import {
  sdCalendarClockText,
  sdCalendarColor,
  sdCalendarDayDiff,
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
  sdCalendarWeekday,
  sdCalendarWorkingRanges,
  type SdCalendarPlacement,
  type SdCalendarTarget,
} from '../../calendar/src/calendar.utils.js';
import {
  ScheduleSession,
  isMain,
  pointOf,
  scheduleStart,
  type Key,
  type Press,
  type ScheduleFacts,
  type ScheduleState,
} from '../../calendar/src/schedule-session.js';
import {
  schedulerCursorLabel,
  schedulerFlips,
  schedulerGroupKey,
  schedulerHoursOf,
  schedulerTargetText,
  type SchedulerAxis,
  type SchedulerBlock,
  type SchedulerMoving,
  type SchedulerPlaced,
  type SchedulerResourceRow,
  type SchedulerRow,
  type SchedulerSizes,
  type SchedulerSpan,
  type SchedulerTarget,
  type SchedulerTier,
} from './scheduler-view.js';
import type {
  SdSchedulerCellSelect,
  SdSchedulerCreateContext,
  SdSchedulerEvent,
  SdSchedulerMoveError,
  SdSchedulerMoveRequest,
  SdSchedulerOption,
  SdSchedulerRange,
  SdSchedulerResource,
  SdSchedulerView,
  SdSchedulerVisibleRange,
} from './scheduler.model.js';
import {
  sdSchedulerColumnSpan,
  sdSchedulerGroups,
  sdSchedulerNextResource,
  sdSchedulerResizeLastDay,
  sdSchedulerRowAt,
  type SdSchedulerHitRow,
} from './scheduler.utils.js';

/** The dashed block of a new event. */
export interface SchedulerGhost extends SchedulerSpan {
  readonly resourceId: string;
  /** `onCreate` runs. */
  readonly pending: boolean;
  /** `creatable` refuses it. */
  readonly blocked: boolean;
}
/** Where a dragged block would go. */
export interface SchedulerProposal {
  readonly id: string;
  readonly target: SchedulerTarget;
  /** `droppable` refuses the resource or the time. */
  readonly blocked: boolean;
  /** Over the row of a group or outside the scheduler, where letting go changes nothing. */
  readonly nowhere: boolean;
  readonly label: string;
  /** The label is in front of the block. */
  readonly flip: boolean;
  readonly title: string;
  readonly color: string;
  readonly customColor: string | null;
  readonly tier: SchedulerTier;
}
/** The slot that the keys are at. `minutes` counts on the day view only. */
export interface SchedulerCursor {
  readonly rowKey: string;
  readonly day: string;
  readonly minutes: number;
}
export interface SchedulerSessionState<T> extends ScheduleState {
  readonly moving: SchedulerMoving<T> | null;
  readonly ghost: SchedulerGhost | null;
  readonly proposal: SchedulerProposal | null;
  /** The new end of a block while its edge is dragged. */
  readonly resize: { readonly id: string; readonly target: SchedulerTarget } | null;
  readonly cursor: SchedulerCursor | null;
  readonly collapsed: ReadonlySet<string>;
  /** As drawn, once the page has a layout. */
  readonly sizes: SchedulerSizes | null;
}

export interface SchedulerFacts<T, R>
  extends ScheduleFacts<SdSchedulerEvent<T>, SdSchedulerView>, SchedulerAxis {
  readonly option: SdSchedulerOption<T, R>;
  readonly range: SdSchedulerVisibleRange;
  /** The days that are drawn when another day is chosen. */
  readonly columnsAt: (day: string) => readonly string[];
  readonly resources: readonly SdSchedulerResource<R>[];
  readonly byId: ReadonlyMap<string, SdSchedulerResource<R>>;
  readonly rows: readonly SchedulerRow<T, R>[];
  readonly placed: readonly SchedulerPlaced<T>[];
  readonly working: SdCalendarWorkingHours | null;
  /** The time at the start when the day view opens. */
  readonly opensAt: number;
  readonly sizes: SchedulerSizes;
  /** `renderCell` draws the days, so there are no blocks. */
  readonly cells: boolean;
  readonly onRangeChange: ((range: SdSchedulerVisibleRange) => void) | undefined;
  readonly onMove: ((request: SdSchedulerMoveRequest<T, R>) => void) | undefined;
  readonly onMoveError: ((error: SdSchedulerMoveError<T, R>) => void) | undefined;
  readonly onCellSelect: ((cell: SdSchedulerCellSelect<T, R>) => void) | undefined;
}

export class SchedulerSession<T, R> extends ScheduleSession<
  SdSchedulerEvent<T>,
  SdSchedulerView,
  SchedulerFacts<T, R>,
  SchedulerSessionState<T>
> {
  /** What the last load was for. */
  #source: { readonly option: SdSchedulerOption<T, R>; readonly ids: string; readonly range: string } | null =
    null;
  /** Counts the lists of resources, so that another list clears the events. */
  #generation = 0;
  #view: SdSchedulerView | null = null;
  #cursorNext = false;

  constructor() {
    super('SdScheduler', {
      ...scheduleStart(),
      proposal: null,
      resize: null,
      cursor: null,
      collapsed: new Set(),
      sizes: null,
    });
  }

  protected settle(): void {
    if (!this.#cursorNext) return;
    this.#cursorNext = false;
    this.#revealCursor();
  }

  protected grid(): HTMLElement | null {
    return this.region('grid');
  }

  // Loading.

  /** The source, the resources or the range is another one. */
  show(
    option: SdSchedulerOption<T, R>,
    resources: readonly SdSchedulerResource<R>[],
    visible: SdSchedulerVisibleRange,
  ) {
    const range = sdCalendarRangeKey(visible);
    const last = this.#source;
    if (range !== last?.range) this.facts.onRangeChange?.(visible);
    this.#keepGroups(resources);
    // Another list with the same resources only changes what the rows show.
    const ids = JSON.stringify(resources.map(({ id }) => id));
    if (last?.option === option && last.ids === ids && last.range === range) return;
    if (last && last.ids !== ids) this.#generation++;
    // Another range only cancels a move.
    if (last && (last.option !== option || last.ids !== ids)) this.abortCreate();
    this.#source = { option, ids, range };
    this.#load(option, resources, visible);
  }

  reload(): void {
    this.#load(this.facts.option, this.facts.resources, this.facts.range);
  }

  #load(
    option: SdSchedulerOption<T, R>,
    resources: readonly SdSchedulerResource<R>[],
    { from, to, view }: SdSchedulerVisibleRange,
  ): void {
    if (!resources.length) {
      this.abortMove();
      this.tick();
      this.loader.clear();
      return;
    }
    const resourceIds = resources.map(({ id }) => id);
    this.load(`${sdCalendarRangeKey({ from, to, view })}|${this.#generation}`, (signal) =>
      option.dataSource.onLoad({ from, to, view, resourceIds, signal }),
    );
  }

  // Groups.

  toggleGroup(name: string): void {
    const collapsed = new Set(this.state.value.collapsed);
    if (!collapsed.delete(name)) collapsed.add(name);
    this.set({ collapsed });
  }

  /** A group that is gone is open when it comes back. */
  #keepGroups(resources: readonly SdSchedulerResource<R>[]): void {
    const { collapsed } = this.state.value;
    const kept = new Set([...collapsed].filter((name) => resources.some(({ group }) => group === name)));
    if (kept.size < collapsed.size) this.set({ collapsed: kept });
  }

  // The keys of an event.

  itemKey(key: Key, { event, placement }: SchedulerBlock<T, R>): void {
    if (key.ctrlKey || key.metaKey || this.selectKey(key, event)) return;
    if (!key.altKey || !key.key.startsWith('Arrow')) return;
    key.preventDefault();
    key.stopPropagation();
    const { move } = this.facts.option;
    if (!move) return;
    const { axis = 'both' } = move;
    const { resourceId } = event;
    const same = { ...sdCalendarTargetOf(placement), resourceId };
    if (key.key === 'ArrowUp' || key.key === 'ArrowDown') {
      if (axis === 'time') return;
      const direction = key.key === 'ArrowDown' ? 1 : -1;
      const { ungrouped, groups } = sdSchedulerGroups(this.facts.resources);
      // Those of a closed group as well. An accepted move opens it.
      const ids = [...ungrouped, ...groups.flatMap(({ resources }) => resources)].map(({ id }) => id);
      const accepts = (id: string) => this.#droppable(event, { ...same, resourceId: id });
      const next = sdSchedulerNextResource(ids, resourceId, direction, accepts);
      const neighbour = ids[ids.indexOf(resourceId) + direction];
      if (next) void this.#move(event.id, { ...same, resourceId: next }, 'keyboard', true);
      else if (neighbour) this.#sayBlocked(neighbour);
      return;
    }
    if (axis === 'resource') return;
    const direction = this.forward(key.key) ? 1 : -1;
    if (key.shiftKey) {
      const target = this.#resized(
        placement,
        resourceId,
        direction * sdCalendarMoveStep(this.facts.step),
        direction,
      );
      if (target) void this.#move(event.id, target, 'resize', true);
      return;
    }
    const target =
      this.facts.view === 'day' && placement.inGrid
        ? this.#shifted(placement, resourceId, (direction * sdCalendarMoveStep(this.facts.step)) / 60)
        : { ...sdCalendarShiftDays(placement, direction), resourceId };
    void this.#move(event.id, target, 'keyboard', true);
  }

  /** The same event with another end, or `null` when its end cannot change here. */
  #resized(
    placement: SdCalendarPlacement,
    resourceId: string,
    minutes: number,
    columns: number,
  ): SchedulerTarget | null {
    const same = { ...sdCalendarTargetOf(placement), resourceId };
    if (this.facts.view === 'day') {
      if (!placement.inGrid) return null;
      const { startMinutes, endMinutes } = placement;
      return { ...same, endMinutes: sdCalendarResizeEnd(startMinutes, endMinutes, minutes, this.facts.step) };
    }
    const endDay = placement.allDay ? sdSchedulerResizeLastDay(placement, this.facts.columns, columns) : null;
    return endDay ? { ...same, endDay } : null;
  }

  /** The same event later by `shift` hours on the day view, or by `shift` columns, as far as the days on screen go. */
  #shifted(placement: SdCalendarPlacement, resourceId: string, shift: number): SchedulerTarget {
    const { view, columns, step } = this.facts;
    if (view === 'day') {
      if (!placement.inGrid) return { ...sdCalendarTargetOf(placement), resourceId };
      const day = columns[0]!;
      const length = placement.endMinutes - placement.startMinutes;
      const start = sdCalendarSnapMove(placement.startMinutes, shift * 60, length, sdCalendarMoveStep(step));
      return {
        ...{ allDay: false, resourceId },
        ...{ startDay: day, startMinutes: start, endDay: day, endMinutes: start + length },
      };
    }
    const span = sdSchedulerColumnSpan(placement, columns) ?? { from: 0, to: 0 };
    const last = columns.length - 1 - (span.to - span.from);
    const next = Math.min(last, Math.max(0, span.from + Math.round(shift)));
    return {
      ...sdCalendarShiftDays(placement, sdCalendarDayDiff(columns[span.from]!, columns[next]!)),
      resourceId,
    };
  }

  // Creating.

  /** A press on the time area of a resource, outside the events. */
  pressTrack(press: Press, resourceId: string): void {
    if (!isMain(press) || this.facts.cells || !(press.target instanceof Element)) return;
    const track = press.target.closest<HTMLElement>('[data-track]');
    if (!track || press.target.closest('[data-event-id]')) return;
    const touch = press.pointerType === 'touch';
    const from = pointOf(press);
    const anchor = this.#valueAt(from.x, track);
    let moved = false;
    let swept: SchedulerSpan | null = null;
    const clear = () => {
      if (!this.operation.busy) this.set({ ghost: null });
    };
    this.release();
    this.release = watchPointer(press, {
      move: (event) => {
        const to = pointOf(event);
        if (!moved && Math.hypot(to.x - from.x, to.y - from.y) < PRESS_SLOP) return;
        moved = true;
        // A finger scrolls instead.
        const { option, locked } = this.facts;
        if (touch || !option.create || locked || this.operation.busy) return;
        swept = this.#sweep(anchor, this.#valueAt(to.x, track));
        const blocked = this.#isOutSpan(swept) || !this.#creatable(resourceId, swept);
        this.set({ ghost: { ...swept, resourceId, pending: false, blocked } });
      },
      up: () => {
        clear();
        this.facts.setSelected(null);
        if (moved && !swept) return;
        void this.#create(resourceId, swept ?? this.#slot(anchor));
      },
      cancel: clear,
    });
  }

  /** The minute of the day view under `x`, or the column. */
  #valueAt(x: number, track: HTMLElement): number {
    const { view, columns, sizes } = this.facts;
    const box = track.getBoundingClientRect();
    const part = (this.rtl ? box.right - x : x - box.left) / (box.width || sizes.track);
    return view === 'day'
      ? Math.min(1439, Math.max(0, part * 1440))
      : Math.min(columns.length - 1, Math.max(0, Math.floor(part * columns.length)));
  }

  #slot(value: number): SchedulerSpan {
    return this.facts.view === 'day' ? sdCalendarSlot(value, this.facts.step) : { start: value, end: value };
  }

  #sweep(anchor: number, value: number): SchedulerSpan {
    if (this.facts.view === 'day') return sdCalendarSweep(anchor, value, this.facts.step);
    return { start: Math.min(anchor, value), end: Math.max(anchor, value) };
  }

  /** Minutes of the day on screen, or whole days. */
  #targetOf({ start, end }: SchedulerSpan): SdCalendarTarget {
    const { view, columns } = this.facts;
    if (view === 'day')
      return {
        ...{ allDay: false, startDay: columns[0]!, startMinutes: start },
        ...{ endDay: columns[0]!, endMinutes: end },
      };
    return {
      allDay: true,
      startDay: columns[start]!,
      startMinutes: 0,
      endDay: columns[end]!,
      endMinutes: 1440,
    };
  }

  #isOutSpan(span: SchedulerSpan): boolean {
    const { startDay, endDay } = this.#targetOf(span);
    return this.isOut(startDay) || this.isOut(endDay);
  }

  #context(resource: SdSchedulerResource<R>, span: SchedulerSpan): SdSchedulerCreateContext<R> {
    const { clock, transform } = this.facts;
    return {
      ...sdCalendarRangeOf(this.#targetOf(span), clock, transform),
      resourceId: resource.id,
      resource,
    };
  }

  #creatable(resourceId: string, span: SchedulerSpan): boolean {
    const resource = this.facts.byId.get(resourceId);
    return !!resource && calendarAllows(this.facts.option.create?.creatable, this.#context(resource, span));
  }

  async #create(resourceId: string, span: SchedulerSpan): Promise<void> {
    const { option, byId, locked } = this.facts;
    const { create } = option;
    const resource = byId.get(resourceId);
    if (!create || !resource || locked || this.operation.busy) return;
    if (this.#isOutSpan(span)) return this.sayOut();
    const args = this.#context(resource, span);
    if (!calendarAllows(create.creatable, args)) return;
    await runCalendarCreate<SdSchedulerCreateContext<R>, SdSchedulerEvent<T>>(this.pipeline, {
      args,
      onCreate: create.onCreate,
      show: (waiting) =>
        this.set({ ghost: waiting ? { ...span, resourceId, pending: true, blocked: false } : null }),
      accept: (event) => {
        this.loader.update((items) => [...items, event]);
        this.facts.setSelected(event.id);
      },
    });
  }

  /** Enter on a slot, or a click on a cell: a cell with events is selected, and an empty one makes an event. */
  activate(row: SchedulerResourceRow<T, R>, day: string, minutes = 0): void {
    const { view, columns, step, disabled, onCellSelect } = this.facts;
    const { resource } = row;
    const events = row.cells?.find((cell) => cell.day === day)?.context.events ?? [];
    if (events.length) {
      if (!disabled) onCellSelect?.({ resource, date: day, events });
      return;
    }
    const column = columns.indexOf(day);
    const span =
      view === 'day'
        ? { start: minutes, end: Math.min(1440, minutes + step) }
        : { start: column, end: column };
    void this.#create(resource.id, span);
  }

  // Moving.

  move(
    id: string,
    to: {
      start: SdCalendarDateInput;
      end?: SdCalendarDateInput | null;
      allDay?: boolean;
      resourceId?: string;
    },
    source: SdCalendarMoveSource,
  ): Promise<boolean> {
    const found = this.facts.placed.find(({ event }) => event.id === id);
    const target = found && sdCalendarMoveTarget(found.placement, to, !!found.event.allDay, this.facts.clock);
    if (!target) return Promise.resolve(false);
    return this.#move(id, { ...target, resourceId: to.resourceId ?? found.event.resourceId }, source, false);
  }

  #droppable(event: SdSchedulerEvent<T>, target: SchedulerTarget): boolean {
    const { byId, option, clock, transform } = this.facts;
    const { resourceId } = target;
    const resource = byId.get(resourceId);
    if (!resource) return false;
    const to: SdSchedulerRange = { ...sdCalendarRangeOf(target, clock, transform), resourceId };
    try {
      return calendarAllows(option.move?.droppable, { event, to, resource });
    } catch {
      this.warn(`move.droppable failed for the event "${event.id}", so it cannot go there.`);
      return false;
    }
  }

  #sayBlocked(resourceId: string): void {
    const resource = this.facts.byId.get(resourceId)?.title ?? resourceId;
    this.announcer.announce(this.facts.t('core.component.scheduler.drop-blocked', { resource }));
  }

  async #move(id: string, target: SchedulerTarget, source: SdCalendarMoveSource, keyboard: boolean) {
    const { option, locked, cells, placed, byId, clock, transform } = this.facts;
    const { move } = option;
    if (!move || locked || cells || this.operation.busy) return false;
    const found = placed.find((item) => item.event.id === id);
    const resource = byId.get(target.resourceId);
    if (!found || !resource || !calendarAllows(move.movable, found.event)) return false;
    const { event } = found;
    const from: SdSchedulerRange = {
      ...sdCalendarRangeOf(found.placement, clock, transform),
      resourceId: event.resourceId,
    };
    const to: SdSchedulerRange = {
      ...sdCalendarRangeOf(target, clock, transform),
      resourceId: target.resourceId,
    };
    const sameTime = from.start === to.start && from.end === to.end && from.allDay === to.allDay;
    const sameRow = from.resourceId === to.resourceId;
    if (sameTime && sameRow) return false;
    if ((move.axis === 'time' && !sameRow) || (move.axis === 'resource' && !sameTime)) return false;
    if (this.isOut(target.startDay) || this.isOut(sdCalendarLastDayOf(target))) {
      this.sayOut();
      return false;
    }
    if (!this.#droppable(event, target)) {
      this.#sayBlocked(target.resourceId);
      return false;
    }
    const moved: SdSchedulerEvent<T> = { ...event, ...to };
    return runCalendarMove<SdSchedulerMoveRequest<T, R>>(this.pipeline, {
      ...{ id, title: event.title, recurring: !!event.occurrence, source, keyboard },
      allowed: () => calendarAllows(move.movable, event) && this.#droppable(event, target),
      request: (scope, signal) => ({ event, from, to, resource, source, scope, signal }),
      onMove: move.onMove,
      show: (saving) => this.set({ moving: saving === null ? null : { id, event: moved, saving } }),
      accept: (request) => {
        const { range } = this.facts;
        this.loader.update((items) => items.map((item) => (item.id === id ? moved : item)));
        if (resource.group && this.state.value.collapsed.has(resource.group))
          this.toggleGroup(resource.group);
        if (target.startDay < range.from || target.startDay > range.to) this.facts.setDate(target.startDay);
        this.facts.onMove?.(request);
        return this.#movedText(request, target);
      },
      refuse: (request, outcome) =>
        this.facts.onMoveError?.(
          outcome.kind === 'error'
            ? { request, reason: 'error', error: outcome.error }
            : { request, reason: 'rejected' },
        ),
    });
  }

  #movedText(
    { event, from, to, resource, source }: SdSchedulerMoveRequest<T, R>,
    target: SchedulerTarget,
  ): string {
    const { t, formats, view } = this.facts;
    if (from.resourceId === to.resourceId)
      return sdCalendarMovedText(event.title, target, from, to, source, formats, t);
    const { startDay, startMinutes, allDay } = target;
    const day = `${sdCalendarWeekdayLong(formats, startDay)} ${sdCalendarDateText(formats, startDay, false)}`;
    const time = sdCalendarClockText(startMinutes);
    const start = allDay ? day : view === 'day' ? time : `${day}, ${time}`;
    return t('core.component.scheduler.moved-resource', { resource: resource.title, start });
  }

  /** A press on a block that can be moved, to another time and another row. */
  pressItem(press: Press, item: SchedulerBlock<T, R>): void {
    const scroller = this.scroller();
    if (!isMain(press) || !item.movable || !scroller) return;
    const { event, placement } = item;
    const axis = this.facts.option.move?.axis ?? 'both';
    const look = { id: event.id, title: event.title, tier: item.tier, ...sdCalendarColor(event.color) };
    const { rtl } = this;
    let at: Point;
    let rows: readonly SdSchedulerHitRow[] = [];
    let sticky = { block: 0, inline: 0 };
    let picked = 0;
    let unit = 1;
    // What stays as it is while the pointer is over the days on top or the resources.
    let row = event.resourceId;
    let shift = 0;
    let shown = '';
    // `droppable` is asked once for each place.
    const asked = new Map<string, boolean>();
    /** From the start of the time area, wherever that was scrolled to. */
    const inline = (area: DOMRect) => {
      const inArea = rtl ? area.right - at.x : at.x - area.left;
      return { inArea, offset: inArea + Math.abs(scroller.scrollLeft) - sticky.inline };
    };
    const place = () => {
      const { byId, formats, sizes } = this.facts;
      const area = scroller.getBoundingClientRect();
      const outside = at.x < area.left || at.x > area.right || at.y < area.top || at.y > area.bottom;
      let onGroup = false;
      if (axis !== 'time' && at.y >= area.top + sticky.block) {
        const under = sdSchedulerRowAt(rows, at.y - area.top + scroller.scrollTop);
        if (under?.resourceId) row = under.resourceId;
        else onGroup = !!under;
      }
      const { inArea, offset } = inline(area);
      if (axis !== 'resource' && inArea >= sticky.inline) shift = (offset - picked) / unit;
      const target = this.#shifted(placement, row, axis === 'resource' ? 0 : shift);
      const where = `${row}|${target.startDay} ${target.startMinutes}`;
      const nowhere = onGroup || outside;
      const now = `${where}|${nowhere}`;
      if (now === shown) return;
      shown = now;
      if (!asked.has(where)) asked.set(where, this.#droppable(event, target));
      const other = row === event.resourceId ? undefined : byId.get(row)?.title;
      const label = schedulerTargetText(formats, target, other);
      const flip = schedulerFlips(this.facts, target, sizes.track);
      this.set({ proposal: { ...look, target, blocked: !asked.get(where), nowhere, label, flip } });
    };
    const scroll = () => {
      const box = scroller.getBoundingClientRect();
      const area = {
        top: box.top + sticky.block,
        bottom: box.bottom,
        left: rtl ? box.left : box.left + sticky.inline,
        right: rtl ? box.right - sticky.inline : box.right,
      };
      this.edge.update(scroller, area, at, { x: axis !== 'resource', y: axis !== 'time' }, () => {
        place();
        scroll();
      });
    };
    this.release();
    const cancel = pressDrag(press, {
      start: (point, touch) => {
        // Something else may have locked the scheduler while the finger rested.
        if (this.facts.locked) return false;
        at = point;
        const area = scroller.getBoundingClientRect();
        rows = [...scroller.querySelectorAll<HTMLElement>('[data-row]')].map((element) => {
          const box = element.getBoundingClientRect();
          const top = box.top - area.top + scroller.scrollTop;
          const { row: key = '', resourceId = null } = element.dataset;
          return { key, resourceId, top, bottom: top + box.height };
        });
        sticky = { block: this.#headHeight(), inline: this.facts.sizes.resource };
        const { view, columns, sizes } = this.facts;
        unit = sizes.track / (view === 'day' ? 24 : columns.length);
        picked = inline(area).offset;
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
        if (!dropped || !proposal || proposal.nowhere) return;
        if (proposal.blocked) this.#sayBlocked(proposal.target.resourceId);
        else void this.#move(event.id, proposal.target, 'drag', false);
      },
    });
    this.release = () => {
      cancel();
      this.edge.stop();
      if (this.state.value.proposal) this.set({ proposal: null });
    };
  }

  /** A press on the end of a block. */
  pressEdge(press: Press, { event, placement, resizable }: SchedulerBlock<T, R>): void {
    if (!isMain(press) || !resizable) return;
    const { id, resourceId } = event;
    const sign = this.rtl ? -1 : 1;
    let target: SchedulerTarget | null = null;
    this.release();
    this.dismiss();
    this.release = watchPointer(press, {
      move: ({ clientX }) => {
        const part = (sign * (clientX - press.clientX)) / this.facts.sizes.track;
        const columns = Math.round(part * this.facts.columns.length);
        target = this.#resized(placement, resourceId, part * 1440, columns);
        this.set({ resize: target && { id, target } });
      },
      up: () => {
        this.set({ resize: null });
        if (target) void this.#move(id, target, 'resize', false);
      },
      cancel: () => this.set({ resize: null }),
    });
  }

  // The keys of the grid.

  /** The rows that the keys stop at. An open group is only a heading. */
  #stops(): readonly SchedulerRow<T, R>[] {
    return this.facts.rows.filter((row) => row.kind === 'resource' || row.collapsed);
  }

  #slots(row: SchedulerRow<T, R>, day: string) {
    const { working } = this.facts;
    const hours = row.kind === 'resource' ? schedulerHoursOf(row.resource, working) : working;
    return sdCalendarWorkingRanges(hours, sdCalendarWeekday(day)) ?? [];
  }

  /** Where the keys start: the first resource, on the day of the scheduler, at its first working hour. */
  #cursor(): SchedulerCursor | null {
    const { cursor } = this.state.value;
    const { columns, input, step } = this.facts;
    const stops = this.#stops();
    if (cursor && stops.some(({ key }) => key === cursor.rowKey) && columns.includes(cursor.day))
      return cursor;
    const first = stops.find(({ kind }) => kind === 'resource') ?? stops[0];
    if (!first) return null;
    const day = columns.includes(input.date) ? input.date : columns[0]!;
    return {
      rowKey: first.key,
      day,
      minutes: sdCalendarSlot(this.#slots(first, day)[0]?.start ?? 480, step).start,
    };
  }

  focusGrid(): void {
    this.set({ cursor: this.#cursor() });
  }

  gridKey(key: Key): void {
    const cursor = this.#cursor();
    if (!cursor) return;
    const { view, step, columns, input } = this.facts;
    const stops = this.#stops();
    const index = stops.findIndex((row) => row.key === cursor.rowKey);
    const row = stops[index]!;
    const byDay = view === 'day';
    const jump = key.ctrlKey || key.metaKey;
    if (key.key === 'Enter' || key.key === ' ') {
      if (jump) return;
      key.preventDefault();
      if (key.altKey && key.key === 'Enter') {
        const group = row.kind === 'group' ? row.name : row.group;
        if (!group) return;
        this.toggleGroup(group);
        this.set({ cursor: { ...cursor, rowKey: schedulerGroupKey(group) } });
      } else if (row.kind === 'resource') this.activate(row, cursor.day, cursor.minutes);
      return;
    }
    if (key.altKey || (jump && key.key !== 'Home' && key.key !== 'End')) return;
    /** Goes to other days, and answers the ones that are drawn then. */
    const turn = (direction: 1 | -1) => {
      if (!this.facts.canShift(direction)) return null;
      this.shift(direction);
      return this.facts.columnsAt(sdCalendarShiftDate(input, direction));
    };
    let next = cursor;
    switch (key.key) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        const direction = this.forward(key.key) ? 1 : -1;
        const minutes = cursor.minutes + direction * step;
        const day = byDay ? undefined : columns[columns.indexOf(cursor.day) + direction];
        if (byDay && minutes >= 0 && minutes <= 1440 - step) next = { ...cursor, minutes };
        else if (day) next = { ...cursor, day };
        else {
          // Past the end: the days beside, at their first or their last slot.
          const shifted = turn(direction);
          if (shifted)
            next = {
              ...cursor,
              day: shifted.at(direction > 0 ? 0 : -1)!,
              minutes: byDay ? (direction > 0 ? 0 : 1440 - step) : cursor.minutes,
            };
        }
        break;
      }
      case 'ArrowUp':
      case 'ArrowDown': {
        const to = stops[index + (key.key === 'ArrowDown' ? 1 : -1)];
        if (to) next = { ...cursor, rowKey: to.key };
        break;
      }
      case 'Home':
      case 'End': {
        const home = key.key === 'Home';
        if (jump) {
          const to = stops.filter(({ kind }) => kind === 'resource').at(home ? 0 : -1);
          if (to) next = { ...cursor, rowKey: to.key };
        } else if (byDay) {
          const slots = this.#slots(row, cursor.day);
          const minutes = home ? (slots[0]?.start ?? 480) : (slots.at(-1)?.end ?? 1440) - step;
          next = { ...cursor, minutes: sdCalendarSlot(minutes, step).start };
        } else next = { ...cursor, day: columns.at(home ? 0 : -1)! };
        break;
      }
      case 'PageUp':
      case 'PageDown': {
        const shifted = turn(key.key === 'PageDown' ? 1 : -1);
        if (shifted)
          next = { ...cursor, day: shifted[byDay ? 0 : columns.indexOf(cursor.day)] ?? shifted[0]! };
        break;
      }
      case 't':
      case 'T':
        next = { ...cursor, day: this.today() };
        break;
      default:
        return;
    }
    key.preventDefault();
    this.set({ cursor: next });
    // Where the cursor is says more than the title of the range.
    this.titleNext = false;
    const under = this.facts.rows.find((item) => item.key === next.rowKey);
    if (under) this.announcer.announce(schedulerCursorLabel(this.facts, under, next));
    this.#cursorNext = true;
    this.renderAgain();
  }

  // The page.

  #headHeight(): number {
    return this.region('head')?.getBoundingClientRect().height ?? 0;
  }

  /** Reads the widths from the page, so that styles of the application count. */
  measure(): SchedulerSizes {
    const width = (name: string) => this.region(name)?.getBoundingClientRect().width ?? 0;
    const sizes = { resource: width('corner'), track: width('axis') };
    const { sizes: old } = this.state.value;
    if (!sizes.resource || !sizes.track) return this.facts.sizes;
    if (old?.resource !== sizes.resource || old.track !== sizes.track) this.set({ sizes });
    return sizes;
  }

  /** The day view opens at the working day. A week and a month open at their start, or where today is. */
  reveal(): void {
    const { view, opensAt } = this.facts;
    const opened = view !== this.#view;
    this.#view = view;
    const scroller = this.scroller();
    if (!scroller) return;
    const { track, resource } = this.measure();
    if (view === 'day') {
      if (opened) scroller.scrollLeft = (this.rtl ? -1 : 1) * (opensAt / 1440) * track;
      return;
    }
    if (opened) scroller.scrollLeft = 0;
    const today = scroller.querySelector('[data-axis-day][data-today]')?.getBoundingClientRect();
    if (!today) return;
    const { left, right } = this.#shownArea(scroller, resource);
    if (today.left >= left && today.right <= right) return;
    scroller.scrollLeft += this.rtl ? today.right - right : today.left - left;
  }

  /** The part of the time area that the resources do not cover. */
  #shownArea(scroller: HTMLElement, resource: number): { left: number; right: number } {
    const { left, right } = scroller.getBoundingClientRect();
    return this.rtl ? { left, right: right - resource } : { left: left + resource, right };
  }

  #revealCursor(): void {
    const scroller = this.scroller();
    const cursor = scroller?.querySelector<HTMLElement>('[data-cursor]');
    if (!scroller || !cursor) return;
    const box = cursor.getBoundingClientRect();
    if (!box.width) return;
    const area = scroller.getBoundingClientRect();
    const top = area.top + this.#headHeight();
    if (box.top < top) scroller.scrollTop += box.top - top;
    else if (box.bottom > area.bottom) scroller.scrollTop += box.bottom - area.bottom;
    // The heading of a group is always at the side.
    if (cursor.closest('[data-group]')) return;
    const { left, right } = this.#shownArea(scroller, this.facts.sizes.resource);
    if (box.left < left) scroller.scrollLeft += box.left - left;
    else if (box.right > right) scroller.scrollLeft += box.right - right;
  }
}
