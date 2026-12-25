// Adapted from SDCoreJS Angular v19 at 085d4788d (components/dispatch-board/src/dispatch-board.utils), MIT.
import { sdCalendarDateText, type SdCalendarFormats } from '../../calendar/src/calendar-format.js';
import type { SdDispatchCapacity, SdDispatchCapacityLevel, SdDispatchJob } from './dispatch-board.model.js';

/** From here on, a resource is near its capacity. */
const NEAR = 0.9;
/** 0.63 / 0.7 is 0.8999999999999999. The level must not depend on that. */
const EPSILON = 1e-9;

/** A capacity, ready to draw. */
export interface DispatchLoad {
  readonly used: number;
  readonly max: number;
  readonly unit: string;
  readonly level: SdDispatchCapacityLevel;
  /** The filled part of the bar, from 0 to 1. */
  readonly fill: number;
}

/** `null` for a capacity that is missing or has no use, such as a `max` of 0. */
export function dispatchLoad(capacity: SdDispatchCapacity | null | undefined): DispatchLoad | null {
  if (!capacity) return null;
  const { used, max, unit = '' } = capacity;
  if (!Number.isFinite(used) || !Number.isFinite(max) || max <= 0) return null;
  const ratio = used / max;
  const level =
    used <= 0 ? 'idle' : ratio > 1 + EPSILON ? 'over' : ratio >= NEAR - EPSILON ? 'near' : 'normal';
  return { used, max, unit, level, fill: Math.min(1, Math.max(0, ratio)) };
}

/** At most two decimals, as the language writes them. */
export function dispatchNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
}

/** The jobs that have `keyword` in their title or their description, in the same order. */
export function dispatchFilter<J>(
  jobs: readonly SdDispatchJob<J>[],
  keyword: string,
  locale?: string,
): readonly SdDispatchJob<J>[] {
  const text = keyword.trim().toLocaleLowerCase(locale);
  if (!text) return jobs;
  return jobs.filter(({ title, description = '' }) =>
    `${title}\n${description}`.toLocaleLowerCase(locale).includes(text),
  );
}

const WALL = /^(\d{4})\/(\d{2})\/(\d{2})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?$/;
export const isDay = (value: string) => /^\d{4}\/\d{2}\/\d{2}$/.test(value);

/** A job with a duration ends that many minutes after its start. Otherwise it ends where the scheduler says. */
export function dispatchEnd(
  { start, end, allDay }: { readonly start: string; readonly end: string; readonly allDay: boolean },
  duration?: number,
): string {
  const [, ...parts] = WALL.exec(start) ?? [];
  if (allDay || !duration || !(duration > 0) || !Number.isFinite(duration) || parts[3] === undefined)
    return end;
  const [year, month, day, hour, minute, second] = parts.map((part) => Number(part ?? 0));
  // UTC has no hour that a clock leaves out.
  const at = new Date(Date.UTC(year!, month! - 1, day, hour, minute! + Math.round(duration), second));
  return at.toISOString().slice(0, 19).replaceAll('-', '/').replace('T', ' ');
}

/** `10:00–11:30`, and with the days when there is more than one or no time. */
export function dispatchTime(
  formats: SdCalendarFormats,
  { start, end, allDay }: { readonly start: string; readonly end: string; readonly allDay: boolean },
): string {
  if (!WALL.test(start) || !WALL.test(end)) return `${start}–${end}`;
  const [from, to] = [start, end].map((value) => ({
    day: value.slice(0, 10),
    date: sdCalendarDateText(formats, value.slice(0, 10), false),
    time: value.slice(11, 16) || '00:00',
  })) as [{ day: string; date: string; time: string }, { day: string; date: string; time: string }];
  const same = from.day === to.day;
  if (allDay || (isDay(start) && isDay(end))) return same ? from.date : `${from.date}–${to.date}`;
  return same ? `${from.time}–${to.time}` : `${from.date} ${from.time}–${to.date} ${to.time}`;
}
