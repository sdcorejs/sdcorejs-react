// Adapted from SDCoreJS Angular v19 at 085d4788d (components/scheduler/src/scheduler.component), MIT.
// What the rows draw, worked out from the resources and the events. Nothing here knows React.
import type { SdTemporalValueTransform } from '../../../forms/models/index.js';
import {
  sdCalendarDateText,
  sdCalendarWeekdayLong,
  type SdCalendarFormats,
} from '../../calendar/src/calendar-format.js';
import type { CalendarText } from '../../calendar/src/calendar-pipeline.js';
import type { SdCalendarHoliday, SdCalendarWorkingHours } from '../../calendar/src/calendar.model.js';
import {
  sdCalendarClockText,
  sdCalendarColor,
  sdCalendarDayParts,
  sdCalendarIsOffDay,
  sdCalendarLastDayOf,
  sdCalendarOffSegments,
  sdCalendarOutOfRange,
  sdCalendarPlace,
  sdCalendarRangeOf,
  sdCalendarWeekday,
  sdCalendarWorkingRanges,
  type SdCalendarClock,
  type SdCalendarPlacement,
  type SdCalendarTarget,
} from '../../calendar/src/calendar.utils.js';
import type {
  SdSchedulerCellContext,
  SdSchedulerEvent,
  SdSchedulerEventContext,
  SdSchedulerMoveAxis,
  SdSchedulerRange,
  SdSchedulerResource,
  SdSchedulerResourceContext,
  SdSchedulerView,
} from './scheduler.model.js';
import {
  sdSchedulerColumnBox,
  sdSchedulerColumnSpan,
  sdSchedulerDayBox,
  sdSchedulerDaySpan,
  sdSchedulerGroups,
  sdSchedulerLanes,
  sdSchedulerLaneTop,
  sdSchedulerResizeLastDay,
  sdSchedulerRowHeight,
  type SdSchedulerLaneItem,
  type SdSchedulerPlacement,
} from './scheduler.utils.js';

/** Where an event should go: its wall clock and its resource. */
export type SchedulerTarget = SdCalendarTarget & { readonly resourceId: string };

/** A move that waits: the event is drawn as it would be after it. */
export interface SchedulerMoving<T> {
  readonly id: string;
  readonly event: SdSchedulerEvent<T>;
  /** `onMove` runs. Before that the user is asked for the occurrences. */
  readonly saving: boolean;
}
export interface SchedulerPlaced<T> {
  readonly event: SdSchedulerEvent<T>;
  readonly placement: SdCalendarPlacement;
  readonly pending: boolean;
  readonly saving: boolean;
}

/** Where each event is, which ones name no resource, and which ones cannot be read. */
export function placeSchedulerEvents<T>(
  events: readonly SdSchedulerEvent<T>[],
  moving: SchedulerMoving<T> | null,
  resources: ReadonlyMap<string, unknown>,
  clock: SdCalendarClock,
) {
  const placed: SchedulerPlaced<T>[] = [];
  const unknown: string[] = [];
  const unreadable: string[] = [];
  for (const loaded of events) {
    const pending = moving?.id === loaded.id;
    const event = pending ? moving.event : loaded;
    const placement = resources.has(event.resourceId) ? sdCalendarPlace(event, clock) : null;
    if (placement) placed.push({ event, placement, pending, saving: pending && moving.saving });
    else (resources.has(event.resourceId) ? unreadable : unknown).push(event.id);
  }
  return { placed, unknown, unreadable };
}

// Places on the axis. A span is `[start, end)` in minutes on the day view, and the first and last column otherwise.

export interface SchedulerAxis {
  readonly view: SdSchedulerView;
  readonly columns: readonly string[];
}
export interface SchedulerSpan {
  readonly start: number;
  readonly end: number;
}
interface SchedulerClip extends SchedulerSpan {
  readonly clippedStart: boolean;
  readonly clippedEnd: boolean;
}
/** Free pixels before and after a block. */
const GAPS = { day: [1, 2], other: [2, 3] } as const;
const percent = (part: number) => `${part * 100}%`;
export const schedulerHours = (minutes: number) => `calc(var(--sd-scheduler-hour) * ${minutes / 60})`;

function spanOf({ view, columns }: SchedulerAxis, placement: SdSchedulerPlacement): SchedulerClip | null {
  if (view === 'day') return sdSchedulerDaySpan(placement, columns[0]!);
  const span = sdSchedulerColumnSpan(placement, columns);
  return span && { ...span, start: span.from, end: span.to };
}

export interface SchedulerBox {
  readonly insetInlineStart: string;
  readonly inlineSize: string;
}
/** The place of a block. */
export function schedulerBox({ view, columns }: SchedulerAxis, { start, end }: SchedulerSpan): SchedulerBox {
  const [before, after] = view === 'day' ? GAPS.day : GAPS.other;
  if (view === 'day')
    return {
      insetInlineStart: `calc(var(--sd-scheduler-hour) * ${start / 60} + ${before}px)`,
      inlineSize: `max(12px, calc(var(--sd-scheduler-hour) * ${(end - start) / 60} - ${before + after}px))`,
    };
  const box = sdSchedulerColumnBox({ from: start, to: end }, columns.length);
  return {
    insetInlineStart: `calc(${percent(box.start)} + ${before}px)`,
    inlineSize: `calc(${percent(box.size)} - ${before + after}px)`,
  };
}
/** The place of something that fills its slot: shaded hours, or the cursor of the keys. */
export function schedulerFill({ view, columns }: SchedulerAxis, { start, end }: SchedulerSpan): SchedulerBox {
  if (view === 'day')
    return { insetInlineStart: schedulerHours(start), inlineSize: schedulerHours(end - start) };
  const box = sdSchedulerColumnBox({ from: start, to: end }, columns.length);
  return { insetInlineStart: percent(box.start), inlineSize: percent(box.size) };
}
/** The span of a place that is not that of an event yet. */
export function schedulerTargetSpan(axis: SchedulerAxis, target: SdCalendarTarget): SchedulerSpan {
  const lastDay = sdCalendarLastDayOf(target);
  const inGrid = !target.allDay && lastDay === target.startDay;
  return (
    spanOf(axis, { ...target, inGrid, firstDay: target.startDay, lastDay }) ??
    (axis.view === 'day' ? { start: 0, end: 1440 } : { start: 0, end: 0 })
  );
}

/** A label beside a block has room from here. */
const LABEL_ROOM = 160;
/** Whether a label goes in front of `target`, because there is no room after it. */
export function schedulerFlips(axis: SchedulerAxis, target: SdCalendarTarget, track: number): boolean {
  const { end } = schedulerTargetSpan(axis, target);
  const part = axis.view === 'day' ? end / 1440 : (end + 1) / axis.columns.length;
  return track * (1 - part) < LABEL_ROOM;
}
/** "10:00 – 11:30", with the resource in front when that changes. */
export function schedulerTargetText(
  formats: SdCalendarFormats,
  target: SdCalendarTarget,
  resource?: string,
): string {
  const time = target.allDay
    ? `${sdCalendarDateText(formats, target.startDay, false)} – ${sdCalendarDateText(formats, target.endDay, false)}`
    : `${sdCalendarClockText(target.startMinutes)} – ${sdCalendarClockText(target.endMinutes)}`;
  return resource ? `${resource} · ${time}` : time;
}

/** The sizes of the styles, for the time before they are measured. */
const SIZES = { hour: 80, resource: 240, week: 120, month: 28 } as const;
const COMPACT_SIZES = { hour: 64, resource: 120, week: 96, month: 28 } as const;
export interface SchedulerSizes {
  readonly resource: number;
  /** The width of the time area. */
  readonly track: number;
}
export function schedulerSizes(
  { view, columns }: SchedulerAxis,
  compact: boolean,
  width: number,
): SchedulerSizes {
  const sizes = compact ? COMPACT_SIZES : SIZES;
  const { resource } = sizes;
  if (view === 'day') return { resource, track: sizes.hour * 24 };
  // The frame has a line on both sides.
  return { resource, track: Math.max(columns.length * sizes[view], width - resource - 2) };
}

/** Everything the rows share. */
export interface SchedulerScene<T, R> extends SchedulerAxis {
  readonly t: CalendarText;
  readonly clock: SdCalendarClock;
  readonly formats: SdCalendarFormats;
  readonly transform: SdTemporalValueTransform | undefined;
  readonly resources: readonly SdSchedulerResource<R>[];
  /** The events on screen by resource. */
  readonly placed: ReadonlyMap<string, readonly SchedulerPlaced<T>[]>;
  readonly collapsed: ReadonlySet<string>;
  readonly today: string;
  /** The current time, or `null` when past events are not dimmed. */
  readonly dimBefore: number | null;
  readonly minDay: string | null;
  readonly maxDay: string | null;
  readonly working: SdCalendarWorkingHours | null;
  readonly holidays: ReadonlyMap<string, SdCalendarHoliday>;
  readonly movable: (event: SdSchedulerEvent<T>) => boolean;
  readonly axis: SdSchedulerMoveAxis;
  /** The width of the time area. */
  readonly track: number;
  readonly compact: boolean;
  /** `renderCell` draws the days, so there are no blocks. */
  readonly cells: boolean;
  /** In front of the ids of the elements. */
  readonly id: string;
  readonly autoId: string | undefined;
}

/** The hours of a resource: its own, also `null`, or those of the component. */
export const schedulerHoursOf = <R>(
  { workingHours }: SdSchedulerResource<R>,
  working: SdCalendarWorkingHours | null,
) => (workingHours === undefined ? working : workingHours);

export interface SchedulerDay {
  readonly day: string;
  readonly number: number;
  readonly weekday: string;
  readonly openLabel: string;
  readonly today: boolean;
  readonly holiday: SdCalendarHoliday | null;
}
export function schedulerDay<T, R>(
  { t, formats, today, holidays }: SchedulerScene<T, R>,
  day: string,
): SchedulerDay {
  const weekday = sdCalendarWeekday(day) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
  const named = {
    weekday: sdCalendarWeekdayLong(formats, day),
    date: sdCalendarDateText(formats, day, false),
  };
  return {
    day,
    number: sdCalendarDayParts(day)!.day,
    weekday: t(`core.component.calendar.weekday-short-${weekday}`),
    openLabel: t('core.component.scheduler.open-day', named),
    today: day === today,
    holiday: holidays.get(day) ?? null,
  };
}

/** `lg` has room for the title and the time, `md` for the title, and `sm` only for the dot. */
export type SchedulerTier = 'lg' | 'md' | 'sm';
export interface SchedulerBlock<T, R> {
  readonly key: string;
  readonly event: SdSchedulerEvent<T>;
  readonly placement: SdCalendarPlacement;
  readonly range: SdSchedulerRange;
  readonly label: string;
  readonly autoId: string | undefined;
  readonly color: string;
  readonly customColor: string | null;
  readonly recurring: boolean;
  readonly past: boolean;
  readonly pending: boolean;
  readonly saving: boolean;
  readonly movable: boolean;
  /** The end is on screen and may change. */
  readonly resizable: boolean;
  readonly box: SchedulerBox;
  readonly top: number;
  readonly tier: SchedulerTier;
  /** In front of the title in a week or a month. */
  readonly leadTime: string | null;
  readonly time: string;
  readonly clippedStart: boolean;
  readonly clippedEnd: boolean;
  readonly context: SdSchedulerEventContext<T, R>;
}
export interface SchedulerCell<T, R> {
  readonly day: string;
  readonly id: string;
  readonly label: string;
  readonly context: SdSchedulerCellContext<T, R>;
}
export interface SchedulerResourceRow<T, R> {
  readonly kind: 'resource';
  readonly key: string;
  readonly resource: SdSchedulerResource<R>;
  readonly group: string | null;
  readonly height: number;
  readonly headerId: string;
  /** The time area, which the cursor of the keys names. */
  readonly trackId: string;
  readonly autoId: string | undefined;
  readonly blocks: readonly SchedulerBlock<T, R>[];
  /** Hours or days that nobody works, or that are out of bounds. */
  readonly shades: readonly SchedulerSpan[];
  readonly cells: readonly SchedulerCell<T, R>[] | null;
  readonly context: SdSchedulerResourceContext<R>;
}
export interface SchedulerGroupRow {
  readonly kind: 'group';
  readonly key: string;
  readonly name: string;
  readonly headerId: string;
  readonly collapsed: boolean;
  readonly label: string;
  readonly hint: string;
  readonly count: string;
}
export type SchedulerRow<T, R> = SchedulerResourceRow<T, R> | SchedulerGroupRow;

export const schedulerRowKey = (resourceId: string) => 'r:' + resourceId;
export const schedulerGroupKey = (group: string) => 'g:' + group;

/** The resources without a group, and then each group below its own row. */
export function schedulerRows<T, R>(scene: SchedulerScene<T, R>): readonly SchedulerRow<T, R>[] {
  const { t } = scene;
  const { ungrouped, groups } = sdSchedulerGroups(scene.resources);
  const rows: SchedulerRow<T, R>[] = ungrouped.map((resource) => resourceRow(scene, resource, null));
  groups.forEach(({ name, resources }, index) => {
    const collapsed = scene.collapsed.has(name);
    const count = t('core.component.scheduler.group-count', { count: resources.length });
    rows.push({
      kind: 'group',
      key: schedulerGroupKey(name),
      name,
      headerId: `${scene.id}-group-${index}`,
      collapsed,
      label: `${name}, ${count}`,
      hint: t(`core.component.scheduler.group-${collapsed ? 'expand' : 'collapse'}`, { group: name }),
      count,
    });
    if (!collapsed) rows.push(...resources.map((resource) => resourceRow(scene, resource, name)));
  });
  return rows;
}

interface Laid<T> extends SchedulerClip {
  readonly item: SchedulerPlaced<T>;
}

function resourceRow<T, R>(
  scene: SchedulerScene<T, R>,
  resource: SdSchedulerResource<R>,
  group: string | null,
): SchedulerResourceRow<T, R> {
  const token = encodeURIComponent(resource.id);
  const trackId = `${scene.id}-track-${token}`;
  const placed = scene.placed.get(resource.id) ?? [];
  const cells = scene.cells ? resourceCells(scene, resource, placed, trackId) : null;
  const laid: Laid<T>[] = [];
  if (!cells)
    for (const item of placed) {
      const span = spanOf(scene, item.placement);
      if (span) laid.push({ ...span, item });
    }
  // One that waits is drawn on top of the others, in the first lane.
  const beside = laid.filter(({ item }) => !item.pending);
  const { count, order } = sdSchedulerLanes(beside.map((entry) => laneItem(scene, entry)));
  const blocks = order.map(({ index, lane }) => block(scene, beside[index]!, resource, lane, count));
  for (const entry of laid) if (entry.item.pending) blocks.push(block(scene, entry, resource, 0, count));
  return {
    kind: 'resource',
    key: schedulerRowKey(resource.id),
    resource,
    group,
    height: sdSchedulerRowHeight(count),
    headerId: `${scene.id}-resource-${token}`,
    trackId,
    autoId: scene.autoId && `${scene.autoId}-resource-${token}`,
    blocks,
    shades: shades(scene, resource),
    cells,
    context: { resource, group, compact: scene.compact },
  };
}

function laneItem<T, R>({ view }: SchedulerScene<T, R>, { start, end, item }: Laid<T>): SdSchedulerLaneItem {
  const { allDay, startInstant } = item.placement;
  return view === 'day' ? { start, end, allDay } : { start, end: end + 1, allDay, at: startInstant };
}

function resourceCells<T, R>(
  { columns, holidays, today, working, t, formats }: SchedulerScene<T, R>,
  resource: SdSchedulerResource<R>,
  placed: readonly SchedulerPlaced<T>[],
  trackId: string,
): readonly SchedulerCell<T, R>[] {
  const hours = schedulerHoursOf(resource, working);
  return columns.map((day) => {
    const holiday = holidays.get(day) ?? null;
    return {
      day,
      id: `${trackId}-${day}`,
      label: schedulerSlotLabel(t, formats, resource.title, day),
      context: {
        date: day,
        resource,
        events: placed
          .filter(({ placement }) => placement.firstDay <= day && placement.lastDay >= day)
          .map(({ event }) => event),
        holiday,
        today: day === today,
        off: sdCalendarIsOffDay(day, holiday, hours),
      },
    };
  });
}

/** How a slot of the keys is read out. `minutes` only on the day view. */
export function schedulerSlotLabel(
  t: CalendarText,
  formats: SdCalendarFormats,
  resource: string,
  day: string,
  minutes?: number,
): string {
  const named = {
    resource,
    weekday: sdCalendarWeekdayLong(formats, day),
    date: sdCalendarDateText(formats, day, false),
  };
  return minutes === undefined
    ? t('core.component.scheduler.cursor-day', named)
    : t('core.component.scheduler.cursor-time', { ...named, time: sdCalendarClockText(minutes) });
}

/** What the cursor of the keys is on. */
export function schedulerCursorLabel<T, R>(
  { t, formats, view }: Pick<SchedulerScene<T, R>, 't' | 'formats' | 'view'>,
  row: SchedulerRow<T, R>,
  { day, minutes }: { readonly day: string; readonly minutes: number },
): string {
  if (row.kind === 'group') return row.label;
  return schedulerSlotLabel(t, formats, row.resource.title, day, view === 'day' ? minutes : undefined);
}

/** The spans of a row that are gray. Days beside each other are one. */
function shades<T, R>(
  scene: SchedulerScene<T, R>,
  resource: SdSchedulerResource<R>,
): readonly SchedulerSpan[] {
  const { view, columns, holidays, minDay, maxDay, working } = scene;
  const hours = schedulerHoursOf(resource, working);
  const isShaded = (day: string) =>
    sdCalendarIsOffDay(day, holidays.get(day), hours) || sdCalendarOutOfRange(day, minDay, maxDay);
  if (view === 'day') {
    const day = columns[0]!;
    if (isShaded(day)) return [{ start: 0, end: 1440 }];
    return sdCalendarOffSegments(sdCalendarWorkingRanges(hours, sdCalendarWeekday(day)));
  }
  const spans: { start: number; end: number }[] = [];
  columns.forEach((day, column) => {
    if (!isShaded(day)) return;
    const last = spans.at(-1);
    if (last?.end === column - 1) last.end = column;
    else spans.push({ start: column, end: column });
  });
  return spans;
}

function block<T, R>(
  scene: SchedulerScene<T, R>,
  laid: Laid<T>,
  resource: SdSchedulerResource<R>,
  lane: number,
  lanes: number,
): SchedulerBlock<T, R> {
  const { view, columns, t, clock, transform, track, axis, dimBefore } = scene;
  const { item, clippedStart, clippedEnd } = laid;
  const { event, placement, pending, saving } = item;
  const { allDay, inGrid } = placement;
  const width =
    view === 'day'
      ? sdSchedulerDayBox(laid, track / 24).width
      : sdSchedulerColumnBox({ from: laid.start, to: laid.end }, columns.length).size * track -
        GAPS.other[0] -
        GAPS.other[1];
  const start = sdCalendarClockText(placement.startMinutes);
  const range = { ...sdCalendarRangeOf(placement, clock, transform), resourceId: event.resourceId };
  const movable = !scene.cells && scene.movable(event);
  return {
    key: event.id,
    event,
    placement,
    range,
    label: eventLabel(scene, item, resource),
    autoId: scene.autoId && `${scene.autoId}-event-${encodeURIComponent(event.id)}`,
    ...sdCalendarColor(event.color),
    recurring: !!event.occurrence,
    past: dimBefore !== null && placement.endInstant <= dimBefore,
    pending,
    saving,
    movable,
    resizable:
      movable &&
      axis !== 'resource' &&
      (view === 'day' ? inGrid : allDay && sdSchedulerResizeLastDay(placement, columns, 0) !== null),
    box: schedulerBox(scene, laid),
    top: sdSchedulerLaneTop(lane, lanes),
    tier: width >= 120 ? 'lg' : width >= 48 ? 'md' : 'sm',
    leadTime: view !== 'day' && !allDay && width >= 96 ? start : null,
    time: allDay
      ? t('core.component.calendar.all-day')
      : `${start}–${sdCalendarClockText(placement.endMinutes)}`,
    clippedStart,
    clippedEnd,
    context: { event, range, resource, view, compact: width < 48, pending },
  };
}

function eventLabel<T, R>(
  { t, formats }: SchedulerScene<T, R>,
  { event, placement }: SchedulerPlaced<T>,
  { title: resource }: SdSchedulerResource<R>,
): string {
  const { title } = event;
  const date = (day: string) => sdCalendarDateText(formats, day, false);
  const end = sdCalendarClockText(placement.endMinutes);
  const label = placement.allDay
    ? t('core.component.scheduler.event-label-all-day', {
        ...{ title, resource },
        from: date(placement.firstDay),
        to: date(placement.lastDay),
      })
    : t('core.component.scheduler.event-label', {
        ...{ title, resource },
        weekday: sdCalendarWeekdayLong(formats, placement.startDay),
        date: date(placement.startDay),
        start: sdCalendarClockText(placement.startMinutes),
        end: placement.inGrid ? end : `${date(placement.endDay)} ${end}`,
      });
  return event.occurrence ? `${label}, ${t('core.component.calendar.recurring')}` : label;
}
