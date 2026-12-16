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

/** Compile a day-only display pattern once per field locale. The key remains in provider wall time. */
export function calendarFormat(pattern: string | null | undefined, locale: string) {
  const source = pattern || 'dd/MM/yyyy';
  const style = (['short', 'medium', 'long', 'full'] as const).find((name) => name + 'Date' === source);
  if (style) {
    const date = new Intl.DateTimeFormat(locale, { dateStyle: style });
    return (key: string) => {
      const day = carrier(key);
      return day ? date.format(day) : '';
    };
  }
  const tokens = source.match(/''|'(?:[^']|'')*'|y+|M{1,5}|L{1,5}|dd?|E{1,6}|c{1,6}|HH|mm|ss|./gu) ?? [];
  const renderers = tokens.map((token): ((day: Date) => string) => {
    const length = token.length;
    switch (token[0]) {
      case "'":
        return () => (token === "''" ? "'" : token.slice(1, -1).replaceAll("''", "'"));
      case 'y':
        return (day) =>
          String(day.getFullYear())
            .padStart(length, '0')
            .slice(length === 2 ? -2 : 0);
      case 'd':
        return (day) => String(day.getDate()).padStart(length, '0');
      case 'M':
      case 'L': {
        if (length <= 2) return (day) => String(day.getMonth() + 1).padStart(length, '0');
        const month = new Intl.DateTimeFormat(locale, {
          month: length === 5 ? 'narrow' : length === 4 ? 'long' : 'short',
        });
        return (day) => month.format(day);
      }
      case 'c':
      case 'E': {
        if (token === 'c') return (day) => String(day.getDay());
        const weekday = new Intl.DateTimeFormat(locale, {
          weekday: length === 5 ? 'narrow' : length === 4 ? 'long' : 'short',
        });
        return (day) => weekday.format(day);
      }
      default:
        return (day) => (token === 'HH' || token === 'mm' || token === 'ss' ? display(day, token) : token);
    }
  });
  return (key: string) => {
    const day = carrier(key);
    return day ? renderers.map((render) => render(day)).join('') : '';
  };
}
