// Adapted from SDCoreJS Angular v19 at 085d4788d (components/calendar/src/calendar.component), MIT.
// What the views draw, worked out from the events. Nothing here knows React.
import type { SdTemporalValueTransform } from '../../../forms/models/index.js';
import { sdCalendarDateText, sdCalendarWeekdayLong, type SdCalendarFormats } from './calendar-format.js';
import type { CalendarText } from './calendar-pipeline.js';
import type {
  SdCalendarAgendaItemContext,
  SdCalendarDayCellContext,
  SdCalendarEvent,
  SdCalendarEventContext,
  SdCalendarHoliday,
  SdCalendarRange,
  SdCalendarView,
  SdCalendarWorkingHours,
} from './calendar.model.js';
import {
  sdCalendarAllDayLayout,
  sdCalendarClockText,
  sdCalendarColor,
  sdCalendarDayParts,
  sdCalendarIsOffDay,
  sdCalendarMonthWeeks,
  sdCalendarOffSegments,
  sdCalendarOutOfRange,
  sdCalendarPlace,
  sdCalendarRangeOf,
  sdCalendarShiftDate,
  sdCalendarStack,
  sdCalendarVisibleDays,
  sdCalendarWeekday,
  sdCalendarWorkingRanges,
  type SdCalendarClock,
  type SdCalendarPlacement,
  type SdCalendarRangeInput,
  type SdCalendarSpan,
  type SdCalendarTarget,
} from './calendar.utils.js';

/** Height of an hour that the sizes of a block are measured with. */
const HOUR_HEIGHT = 48;

/** A move that waits: the event is drawn at `target`. */
export interface CalendarMoving {
  readonly id: string;
  readonly target: SdCalendarTarget;
  /** `onMove` runs. Before that the user is asked for the occurrences. */
  readonly saving: boolean;
}
export interface CalendarPlaced<T> {
  readonly event: SdCalendarEvent<T>;
  readonly placement: SdCalendarPlacement;
  readonly pending: boolean;
  readonly saving: boolean;
}

/** Where each event is, and which ones cannot be read. */
export function placeEvents<T>(
  events: readonly SdCalendarEvent<T>[],
  moving: CalendarMoving | null,
  clock: SdCalendarClock,
): { placed: readonly CalendarPlaced<T>[]; unreadable: readonly string[] } {
  const placed: CalendarPlaced<T>[] = [];
  const unreadable: string[] = [];
  for (const event of events) {
    const own = sdCalendarPlace(event, clock);
    if (!own) {
      unreadable.push(event.id);
      continue;
    }
    const proposed =
      moving?.id === event.id
        ? sdCalendarPlace({ ...event, ...sdCalendarRangeOf(moving.target, clock, null) }, clock)
        : null;
    placed.push({
      event,
      placement: proposed ?? own,
      pending: !!proposed,
      saving: !!proposed && !!moving?.saving,
    });
  }
  return { placed, unreadable };
}

/** Everything the views share. */
export interface CalendarScene<T> {
  readonly t: CalendarText;
  readonly clock: SdCalendarClock;
  readonly formats: SdCalendarFormats;
  readonly transform: SdTemporalValueTransform | undefined;
  readonly view: SdCalendarView;
  readonly days: readonly string[];
  /** The events that touch the days on screen. */
  readonly placed: readonly CalendarPlaced<T>[];
  readonly today: string;
  /** The current time, or `null` when past events are not dimmed. */
  readonly dimBefore: number | null;
  readonly minDay: string | null;
  readonly maxDay: string | null;
  readonly working: SdCalendarWorkingHours | null;
  readonly holidays: ReadonlyMap<string, SdCalendarHoliday>;
  readonly movable: (event: SdCalendarEvent<T>) => boolean;
  readonly autoId: string | undefined;
}

export interface CalendarDay {
  readonly day: string;
  readonly number: number;
  readonly weekday: string;
  readonly label: string;
  readonly today: boolean;
  readonly off: boolean;
  readonly outOfRange: boolean;
  readonly holiday: SdCalendarHoliday | null;
  readonly offSegments: readonly SdCalendarSpan[];
}
const dateText = <T>(scene: CalendarScene<T>, day: string) => sdCalendarDateText(scene.formats, day, false);
const weekdayText = <T>(scene: CalendarScene<T>, day: string) => sdCalendarWeekdayLong(scene.formats, day);

export function calendarDay<T>(scene: CalendarScene<T>, day: string): CalendarDay {
  const weekday = sdCalendarWeekday(day);
  const holiday = scene.holidays.get(day) ?? null;
  const off = sdCalendarIsOffDay(day, holiday, scene.working);
  return {
    day,
    number: sdCalendarDayParts(day)!.day,
    weekday: scene.t(`core.component.calendar.weekday-short-${weekday as 0 | 1 | 2 | 3 | 4 | 5 | 6}`),
    label: `${weekdayText(scene, day)} ${dateText(scene, day)}`,
    today: day === scene.today,
    off,
    outOfRange: sdCalendarOutOfRange(day, scene.minDay, scene.maxDay),
    holiday,
    offSegments: off ? [] : sdCalendarOffSegments(sdCalendarWorkingRanges(scene.working, weekday)),
  };
}

/** What a block, a bar, a line of a month cell and a row of the agenda have in common. */
export interface CalendarItem<T> {
  readonly key: string;
  readonly event: SdCalendarEvent<T>;
  readonly placement: SdCalendarPlacement;
  readonly range: SdCalendarRange;
  readonly label: string;
  readonly autoId: string | undefined;
  readonly color: string;
  readonly customColor: string | null;
  readonly recurring: boolean;
  readonly past: boolean;
  readonly pending: boolean;
  readonly saving: boolean;
  readonly movable: boolean;
  readonly time: string;
}
export function calendarItem<T>(scene: CalendarScene<T>, placed: CalendarPlaced<T>): CalendarItem<T> {
  const { event, placement } = placed;
  const { t } = scene;
  const start = sdCalendarClockText(placement.startMinutes);
  const end = sdCalendarClockText(placement.endMinutes);
  const recurring = !!event.occurrence;
  const label = placement.allDay
    ? t('core.component.calendar.event-label-all-day', {
        title: event.title,
        from: dateText(scene, placement.firstDay),
        to: dateText(scene, placement.lastDay),
      })
    : t('core.component.calendar.event-label', {
        title: event.title,
        weekday: weekdayText(scene, placement.startDay),
        date: dateText(scene, placement.startDay),
        start,
        end: placement.inGrid ? end : `${dateText(scene, placement.endDay)} ${end}`,
      });
  return {
    key: event.id,
    event,
    placement,
    range: sdCalendarRangeOf(placement, scene.clock, scene.transform),
    label: recurring ? `${label}, ${t('core.component.calendar.recurring')}` : label,
    autoId: scene.autoId && `${scene.autoId}-event-${encodeURIComponent(event.id)}`,
    ...sdCalendarColor(event.color),
    recurring,
    past: scene.dimBefore !== null && placement.endInstant <= scene.dimBefore,
    pending: placed.pending,
    saving: placed.saving,
    movable: scene.movable(event),
    time: placement.allDay ? t('core.component.calendar.all-day') : `${start} – ${end}`,
  };
}

/** How much a block has room for: both lines, two short ones, one, or one small one. */
export type CalendarBlockSize = 'lg' | 'md' | 'sm' | 'xs';
export interface CalendarBlock<T> extends CalendarItem<T> {
  readonly column: number;
  readonly columns: number;
  readonly size: CalendarBlockSize;
  readonly context: SdCalendarEventContext<T>;
}
function calendarBlock<T>(
  scene: CalendarScene<T>,
  placed: CalendarPlaced<T>,
  column: number,
  columns: number,
): CalendarBlock<T> {
  const item = calendarItem(scene, placed);
  const { startMinutes, endMinutes } = placed.placement;
  const height = Math.max(((endMinutes - startMinutes) / 60) * HOUR_HEIGHT - 2, 16);
  return {
    ...item,
    column,
    columns,
    size: height >= 62 ? 'lg' : height >= 34 ? 'md' : height >= 20 ? 'sm' : 'xs',
    context: {
      event: placed.event,
      range: item.range,
      view: scene.view,
      compact: height < 34,
      pending: placed.pending,
    },
  };
}
/** The blocks of the time grid by day. Events at the same time stand side by side. */
export function calendarBlocks<T>(scene: CalendarScene<T>): ReadonlyMap<string, readonly CalendarBlock<T>[]> {
  const byDay = new Map<string, CalendarBlock<T>[]>();
  for (const day of scene.days) {
    const placed = scene.placed.filter(({ placement }) => placement.inGrid && placement.startDay === day);
    if (!placed.length) continue;
    // One that waits takes the whole width, on top of the others.
    const beside = placed.filter(({ pending }) => !pending);
    const blocks = sdCalendarStack(
      beside.map(({ placement }) => ({ start: placement.startMinutes, end: placement.endMinutes })),
    ).map(({ index, column, columns }) => calendarBlock(scene, beside[index]!, column, columns));
    for (const item of placed) if (item.pending) blocks.push(calendarBlock(scene, item, 0, 1));
    byDay.set(day, blocks);
  }
  return byDay;
}

/** The time in front of the title of an event that is not all day. */
const lineText = <T>({ event, placement }: CalendarPlaced<T>) =>
  placement.allDay ? event.title : `${sdCalendarClockText(placement.startMinutes)} ${event.title}`;

export interface CalendarBar<T> extends CalendarItem<T> {
  readonly row: number;
  readonly from: number;
  readonly to: number;
  readonly clippedStart: boolean;
  readonly clippedEnd: boolean;
  readonly text: string;
  /** The days it covers, when there is more than one. */
  readonly span: string;
}
/** The bars above the time grid. `more` counts the ones that have no room, by day. */
export function calendarBars<T>(scene: CalendarScene<T>) {
  const items = scene.placed.filter(({ placement }) => !placement.inGrid);
  const { bars, rows, more } = sdCalendarAllDayLayout(
    items.map(({ placement }) => placement),
    scene.days,
  );
  return {
    rows,
    more,
    bars: bars.map(({ index, ...bar }): CalendarBar<T> => {
      const placed = items[index]!;
      const { firstDay, lastDay } = placed.placement;
      return {
        ...calendarItem(scene, placed),
        ...bar,
        text: lineText(placed),
        span: firstDay === lastDay ? '' : `${dateText(scene, firstDay)} – ${dateText(scene, lastDay)}`,
      };
    }),
  };
}

/** An event of several days is there more than once. Only the first one has the id for tests. */
function firstOnly<V extends { readonly key: string; readonly autoId: string | undefined }>(
  item: V,
  seen: Set<string>,
): V {
  if (seen.has(item.key)) return { ...item, autoId: undefined };
  seen.add(item.key);
  return item;
}

export interface CalendarLine<T> {
  readonly key: string;
  /** `null` keeps the place of a bar of another day. */
  readonly item: CalendarItem<T> | null;
  readonly bar: boolean;
  readonly titled: boolean;
  readonly joinStart: boolean;
  readonly joinEnd: boolean;
  readonly text: string;
}
export interface CalendarCell<T> {
  readonly day: CalendarDay;
  readonly inMonth: boolean;
  readonly label: string;
  readonly lines: readonly CalendarLine<T>[];
  readonly more: number;
  /** One dot for each color, at most three. */
  readonly dots: readonly { readonly color: string; readonly customColor: string | null }[];
  readonly context: SdCalendarDayCellContext<T>;
}
export function calendarMonth<T>(
  scene: CalendarScene<T>,
  input: SdCalendarRangeInput,
): readonly (readonly CalendarCell<T>[])[] {
  const { month } = sdCalendarDayParts(input.date)!;
  const seen = new Set<string>();
  return sdCalendarMonthWeeks(input).map((week) => {
    const placed = scene.placed.filter(
      ({ placement }) => placement.lastDay >= week[0]! && placement.firstDay <= week.at(-1)!,
    );
    const spanning = placed.filter(({ placement }) => !placement.inGrid);
    const { bars } = sdCalendarAllDayLayout(
      spanning.map(({ placement }) => placement),
      week,
      Number.POSITIVE_INFINITY,
    );
    return week.map((day, column) => {
      const view = calendarDay(scene, day);
      const slots: (CalendarLine<T> | undefined)[] = [];
      for (const { index, row, from, to } of bars) {
        if (from > column || to < column) continue;
        const entry = spanning[index]!;
        slots[row] = {
          key: entry.event.id,
          item: firstOnly(calendarItem(scene, entry), seen),
          bar: true,
          titled: column === from,
          joinStart: entry.placement.firstDay < day,
          joinEnd: entry.placement.lastDay > day,
          text: lineText(entry),
        };
      }
      const single = { bar: false, titled: false, joinStart: false, joinEnd: false, text: '' };
      const lines = Array.from(
        slots,
        (slot, row): CalendarLine<T> => slot ?? { ...single, key: `gap-${row}`, item: null },
      );
      for (const entry of placed
        .filter(({ placement }) => placement.inGrid && placement.startDay === day)
        .sort((a, b) => a.placement.startMinutes - b.placement.startMinutes))
        lines.push({
          ...single,
          key: entry.event.id,
          item: firstOnly(calendarItem(scene, entry), seen),
          titled: true,
          text: lineText(entry),
        });
      const limit = view.holiday ? 2 : 3;
      const shown = lines.length > limit ? lines.slice(0, limit - 1) : lines;
      const real = (some: readonly CalendarLine<T>[]) => some.filter(({ item }) => item).length;
      const events = placed
        .filter(({ placement }) => placement.firstDay <= day && placement.lastDay >= day)
        .map(({ event }) => event);
      const named = { weekday: weekdayText(scene, day), date: dateText(scene, day), count: events.length };
      const colors = [...new Set(events.map(({ color }) => color ?? 'primary'))];
      const inMonth = sdCalendarDayParts(day)!.month === month;
      return {
        day: view,
        inMonth,
        label: view.holiday
          ? scene.t('core.component.calendar.day-label-holiday', { ...named, holiday: view.holiday.label })
          : scene.t('core.component.calendar.day-label', named),
        lines: shown,
        more: real(lines) - real(shown),
        dots: colors.slice(0, 3).map(sdCalendarColor),
        context: { date: day, events, holiday: view.holiday, today: view.today, inMonth, off: view.off },
      };
    });
  });
}

export interface CalendarAgendaDay<T> {
  readonly day: CalendarDay;
  readonly heading: string;
  readonly rows: readonly (CalendarItem<T> & { readonly context: SdCalendarAgendaItemContext<T> })[];
}
/** The days that have an event or a holiday. */
export function calendarAgenda<T>(scene: CalendarScene<T>): readonly CalendarAgendaDay<T>[] {
  const seen = new Set<string>();
  const found: CalendarAgendaDay<T>[] = [];
  for (const day of scene.days) {
    const placed = scene.placed
      .filter(({ placement }) => placement.firstDay <= day && placement.lastDay >= day)
      .sort(
        (a, b) =>
          Number(b.placement.allDay) - Number(a.placement.allDay) ||
          a.placement.startInstant - b.placement.startInstant,
      );
    const view = calendarDay(scene, day);
    if (!placed.length && !view.holiday) continue;
    found.push({
      day: view,
      heading: `${weekdayText(scene, day)}, ${dateText(scene, day)}`,
      rows: placed.map((entry) => {
        const item = firstOnly(calendarItem(scene, entry), seen);
        const { event, range, pending } = item;
        return { ...item, context: { event, range, view: 'agenda', pending } };
      }),
    });
  }
  return found;
}

/** The hours that are printed: from the first working hour to the last one of the days on screen. */
export function calendarPrintHours(working: SdCalendarWorkingHours | null, days: readonly string[]) {
  const spans = days.flatMap((day) => sdCalendarWorkingRanges(working, sdCalendarWeekday(day)) ?? []);
  if (!spans.length) return { start: 0, hours: 24 };
  const start = Math.min(...spans.map((span) => span.start));
  return { start: start / 60, hours: (Math.max(...spans.map((span) => span.end)) - start) / 60 };
}

/** Whether the days before or after the ones on screen are not all outside the bounds. */
export function calendarCanShift(
  input: SdCalendarRangeInput,
  direction: 1 | -1,
  minDay: string | null,
  maxDay: string | null,
): boolean {
  const days = sdCalendarVisibleDays({ ...input, date: sdCalendarShiftDate(input, direction) });
  return direction < 0 ? !minDay || days.at(-1)! >= minDay : !maxDay || days[0]! <= maxDay;
}

/** The offset of the zone, such as "GMT+7". */
export function calendarZone(clock: SdCalendarClock, now: number): string {
  const zone = clock.timeZone;
  return (
    new Intl.DateTimeFormat('en-US', {
      timeZoneName: 'shortOffset',
      ...(zone && zone !== 'local' ? { timeZone: zone } : {}),
    })
      .formatToParts(now)
      .find(({ type }) => type === 'timeZoneName')?.value ?? ''
  );
}
