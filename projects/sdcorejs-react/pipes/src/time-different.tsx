import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { DateUtilities } from '@sdcorejs/utils/fns';
import { useSdI18n } from '../../core/index.js';
import { useSdDateTime } from '../../services/date-time/index.js';

export type SdTimeDifferentUnit = 'second' | 'minute' | 'hour' | 'day' | 'month';

export interface SdTimeDifferentProps {
  value: unknown;
  /** Format of the date outside the relative range. */
  format?: string;
  /** The largest unit shown as "… ago". Without it the date is always shown. */
  different?: SdTimeDifferentUnit;
}

/** Seconds after which the date is shown. */
const limits: Record<SdTimeDifferentUnit, number> = {
  second: 60,
  minute: 3600,
  hour: 86_400,
  day: 30 * 86_400,
  month: 365 * 86_400,
};

// All values on the page share one timer.
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function everySecond(listener: () => void) {
  listeners.add(listener);
  timer ??= setInterval(() => listeners.forEach((notify) => notify()), 1000);
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    clearInterval(timer);
    timer = undefined;
  };
}

/** Show the age of a date in the language of the page, and the date itself once it is older. */
export function SdTimeDifferent({ value, format = 'dd/MM/yyyy', different }: SdTimeDifferentProps) {
  const dateTime = useSdDateTime();
  const { locale } = useSdI18n();
  const relative = useMemo(() => new Intl.RelativeTimeFormat(locale), [locale]);
  // Local time keeps the parser of the browser. A zone reads a value without an offset in that zone.
  const instant = !DateUtilities.isDate(value)
    ? NaN
    : dateTime.timeZone === 'local'
      ? new Date(value as string | number | Date).getTime()
      : (dateTime.parse(value)?.getTime() ?? NaN);
  const date = Number.isNaN(instant) ? '' : dateTime.toFormat(value, format);
  const limit = different ? limits[different] : 0;
  const text = useCallback(() => {
    const age = Math.round((Date.now() - instant) / 1000);
    if (!(age >= 0 && age < limit)) return date;
    // Keep the unit and the rounding of the utility, which answers in English: "5 minutes ago".
    // In local time the utility reads a date without a time as midnight, so it gets the value itself.
    const start = dateTime.timeZone === 'local' ? (value as string | number | Date) : new Date(instant);
    const [count, unit] = DateUtilities.timeDifference(start).split(' ');
    return relative.format(-Number(count), unit as Intl.RelativeTimeFormatUnit);
  }, [instant, limit, date, relative, dateTime, value]);
  const follow = useCallback(
    (changed: () => void) => {
      const left = () => limit - Math.round((Date.now() - instant) / 1000);
      // A date that stays the same needs no timer.
      if (!(left() > 0 && left() <= limit)) return () => {};
      const stop = everySecond(() => {
        changed();
        if (left() <= 0) stop();
      });
      return stop;
    },
    [instant, limit],
  );
  const shown = useSyncExternalStore(follow, text, () => date);
  if (Number.isNaN(instant)) return null;
  return <time dateTime={new Date(instant).toISOString()}>{shown}</time>;
}
