import { parseDateInput } from '../../date/src/date-input.util.js';
import type { SdDateTimeService } from '../../../services/date-time/index.js';
import {
  sdParseTransformedTemporal,
  ɵsdParseTransformedInstant,
  sdSerializeTemporalValue,
  type SdTemporalValueTransform,
} from '../../models/src/sd-temporal-transform.js';
import type { SdDatetimeModelValue } from './datetime.types.js';
import { display } from '../../date/src/date-adapter.js';

export function carrier(value: SdDatetimeModelValue, dates: SdDateTimeService) {
  if (value == null || value === '') return null;
  const direct = dates.toWallClock(value);
  if (direct) return direct;
  const fallback =
    dates.timeZone === 'local' ? sdParseTransformedTemporal(value) : ɵsdParseTransformedInstant(value);
  return fallback ? dates.toWallClock(fallback) : null;
}

export function precision(value: Date, seconds: boolean) {
  const result = new Date(value);
  result.setSeconds(seconds ? result.getSeconds() : 0, 0);
  return result;
}
export function boundary(value: SdDatetimeModelValue, dates: SdDateTimeService, seconds: boolean) {
  const limit = value === 'TODAY' ? dates.now() : carrier(value, dates);
  return limit ? precision(limit, seconds) : null;
}

export function inputFormat(seconds: boolean) {
  return seconds ? 'dd/MM/yyyy HH:mm:ss' : 'dd/MM/yyyy HH:mm';
}
// Keep a distinction between a malformed edit and an impossible calendar date or clock time.
// The ranges follow datetimeTextError in Angular v19 forms/datetime at 4aa403a1.
const parts = /^([1-9]|[012]\d|3[01])\/(0?[1-9]|1[012])\/(\d{4}) ([012]?\d):([0-6]\d)(?::([0-6]\d))?$/;
type Reading = { error: 'format' | 'calendar'; value: null } | { value: Date; error?: never };
export function parseEdit(text: string): Reading {
  const match = parts.exec(text);
  if (!match) return { error: 'format', value: null };
  const [, day, month, year, hour, minute, second = '00'] = match;
  const parsed = parseDateInput([day?.padStart(2, '0'), month?.padStart(2, '0'), year].join('/'));
  if (!parsed || Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59)
    return { error: 'calendar', value: null };
  // Validate the civil date and numeric units first. Only the local clock may
  // advance through a missing spring hour, matching the v19 date-fns adapter.
  parsed.setHours(Number(hour), Number(minute), Number(second), 0);
  return { value: parsed };
}

export function serialize(
  value: Date | null,
  dates: SdDateTimeService,
  seconds: boolean,
  transform?: SdTemporalValueTransform,
) {
  if (!value) return null;
  const normalized = precision(value, seconds);
  return transform
    ? sdSerializeTemporalValue(dates.fromWallClock(normalized), transform)
    : display(normalized, 'yyyy/MM/dd HH:mm:ss');
}
