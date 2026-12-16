import { DateUtilities } from '@sdcorejs/utils/fns';
import type { SdDateTimeService } from '../../../services/date-time/index.js';
import {
  sdParseTransformedTemporal,
  ɵsdParseTransformedInstant,
  sdSerializeTemporalValue,
  type SdTemporalValueTransform,
} from '../../models/src/sd-temporal-transform.js';
import { parseDateInput } from './date-input.util.js';

export type SdDateModelValue = Date | string | number | null | undefined;

export function asDay(value: SdDateModelValue, dates: SdDateTimeService) {
  if (value == null || value === '') return null;
  let text = dates.toFormat(value, 'dd/MM/yyyy');
  if (!text) {
    const instant =
      dates.timeZone === 'local' ? sdParseTransformedTemporal(value) : ɵsdParseTransformedInstant(value);
    if (instant) text = dates.toFormat(instant, 'dd/MM/yyyy');
  }
  return parseDateInput(text);
}
export function boundary(value: SdDateModelValue, dates: SdDateTimeService) {
  return value === 'TODAY' ? dates.today() : asDay(value, dates);
}
export function display(day: Date | null, format = 'dd/MM/yyyy') {
  return day ? DateUtilities.toFormat(day, format) : '';
}
export function serializeDay(
  day: Date | null,
  dates: SdDateTimeService,
  transform?: SdTemporalValueTransform,
) {
  if (!day) return null;
  return transform
    ? sdSerializeTemporalValue(dates.fromWallClock(day), transform)
    : display(day, 'yyyy/MM/dd');
}

export function dayKey(day: Date) {
  return display(day, 'yyyy/MM/dd');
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
