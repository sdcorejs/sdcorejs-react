import type { SdDateTimeService } from '../../../services/date-time/index.js';
import { asDay, display, serializeDay } from '../../date/src/date-adapter.js';
import { parseDateInput } from '../../date/src/date-input.util.js';
import type { SdChipCalendarModel, SdChipCalendarProps } from './chip-calendar.types.js';

export function dayKey(day: Date) {
  return display(day, 'yyyy/MM/dd');
}
export function carrier(key: string) {
  // The key already represents wall time in the provider zone.
  return parseDateInput(key.slice(8) + '/' + key.slice(5, 7) + '/' + key.slice(0, 4));
}
export function calendarDays(model: SdChipCalendarModel, dates: SdDateTimeService) {
  const unique = new Set<string>();
  for (const v of model ?? []) {
    const day = asDay(v, dates);
    if (day) unique.add(dayKey(day));
  }
  return [...unique];
}
export function wireDays(
  days: string[],
  dates: SdDateTimeService,
  transform: SdChipCalendarProps['transform'],
) {
  return transform ? days.map((day) => serializeDay(carrier(day), dates, transform) ?? day) : [...days];
}
export function firstDay(keys: string[], today: Date, startAt: Date | null) {
  if (startAt) return startAt;
  let result = today;
  let distance = Infinity;
  for (const key of keys) {
    const value = carrier(key);
    if (!value) continue;
    const delta = Math.abs(value.getTime() - today.getTime());
    if (delta < distance || (delta === distance && value > result)) {
      result = value;
      distance = delta;
    }
  }
  return result;
}
export function offsetDay(day: Date, offset: number) {
  const result = new Date(day);
  result.setDate(result.getDate() + offset);
  return result;
}
export function offsetMonth(day: Date, offset: number) {
  const result = new Date(day);
  result.setMonth(result.getMonth() + offset + 1, 0);
  result.setDate(Math.min(day.getDate(), result.getDate()));
  return result;
}
