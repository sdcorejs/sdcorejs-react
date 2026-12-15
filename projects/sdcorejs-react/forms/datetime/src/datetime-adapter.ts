import { DateUtilities } from '@sdcorejs/utils/fns';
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
export function nativeText(value: Date | null, seconds: boolean) {
  return display(value, seconds ? 'yyyy-MM-ddTHH:mm:ss' : 'yyyy-MM-ddTHH:mm');
}
export function fromNative(text: string) {
  // HTML allows the browser to elide :00 even when step is one second.
  return DateUtilities.parseFrom(
    text.replace('T', ' '),
    text.length === 16 ? 'yyyy-MM-dd HH:mm' : 'yyyy-MM-dd HH:mm:ss',
  );
}

// Keep a distinction between a malformed edit and an impossible calendar date or clock time.
// The ranges follow datetimeTextError in Angular v19 forms/datetime at 81176b46.
const parts = /^([1-9]|[012]\d|3[01])\/(0?[1-9]|1[012])\/(\d{4}) ([012]?\d):([0-6]\d)(?::([0-6]\d))?$/;
type Reading = { error: 'format' | 'calendar'; value: null } | { value: Date; error?: never };
export function parseEdit(text: string): Reading {
  const match = parts.exec(text);
  if (!match) return { error: 'format', value: null };
  const [, day, month, year, hour, minute, second = '00'] = match;
  const normalized =
    [day?.padStart(2, '0'), month?.padStart(2, '0'), year].join('/') +
    ' ' +
    [hour?.padStart(2, '0'), minute, second].join(':');
  const parsed = DateUtilities.parseFrom(normalized, inputFormat(true));
  if (!parsed || year === '0000' || display(parsed, inputFormat(true)) !== normalized)
    return { error: 'calendar', value: null };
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
