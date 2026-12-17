import { useMemo } from 'react';
import { NumberUtilities } from '@sdcorejs/utils/fns';
import type { SdNumberFormat } from '../../configurations/index.js';
import { useSdConfiguration } from '../../core/index.js';
import { SdDateTimeService, useSdDateTime } from '../../services/date-time/index.js';

const local = new SdDateTimeService();

/** Format a date as `dd/MM/yyyy`, or null when it is missing or invalid. Local time by default. */
export function sdFormatDate(value: unknown, format = 'dd/MM/yyyy', dateTime = local): string | null {
  return dateTime.toFormat(value, format) || null;
}

/** Format a date with its time, or null when it is missing or invalid. Local time by default. */
export function sdFormatDatetime(
  value: unknown,
  format = 'dd/MM/yyyy HH:mm:ss',
  dateTime = local,
): string | null {
  return dateTime.toFormat(value, format) || null;
}

/** Round to `digits` and group the thousands, or null when the value is not a number. */
export function sdFormatNumber(
  value: unknown,
  digits = 2,
  format: SdNumberFormat = '1,234,567.89',
): string | null {
  if (!NumberUtilities.isNumber(value)) return null;
  const text = Number(value).toFixed(digits);
  return format === '1.234.567,89' ? NumberUtilities.toVN(text) : NumberUtilities.toISO(text);
}

export interface SdFormat {
  date(value: unknown, format?: string): string | null;
  datetime(value: unknown, format?: string): string | null;
  number(value: unknown, digits?: number, format?: SdNumberFormat): string | null;
}

/** The format functions with the time zone and number format of the nearest SdCoreProvider. */
export function useSdFormat(): SdFormat {
  const dateTime = useSdDateTime();
  const configured = useSdConfiguration().format.number;
  return useMemo(
    () => ({
      date: (value, format) => sdFormatDate(value, format, dateTime),
      datetime: (value, format) => sdFormatDatetime(value, format, dateTime),
      number: (value, digits, format = configured) => sdFormatNumber(value, digits, format),
    }),
    [dateTime, configured],
  );
}
