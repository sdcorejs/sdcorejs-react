import { useId, useLayoutEffect, useMemo, useState, type RefObject, type KeyboardEvent } from 'react';
import {
  GlyphChevronDown,
  GlyphChevronLeft,
  GlyphChevronRight,
} from '../../../components/icon/src/lucide.js';
import { useSdI18n } from '../../../core/index.js';
import { antLocales } from '../../../core/antd.js';
import { dayKey, offsetDay, offsetMonth } from './date-adapter.js';
import {
  calendarPage,
  clampDate,
  firstDayOfWeek,
  jumpTo,
  keyboardDate,
  type CalendarView,
} from './calendar-period.js';

interface MonthProps {
  focused: RefObject<HTMLButtonElement | null>;
  active: Date;
  setActive: (day: Date) => void;
  today: Date;
  dateClass: (day: Date) => string;
  allowed: (day: Date) => boolean;
  available?: (first: Date, after: Date) => boolean;
  select: (day: Date) => void;
  min: Date | null;
  max: Date | null;
}

export function MonthGrid({
  focused,
  active,
  setActive,
  today,
  dateClass,
  allowed,
  available,
  select,
  min,
  max,
}: MonthProps) {
  const { locale, language, t } = useSdI18n();
  const hint = useId();
  const [view, setView] = useState<CalendarView>('month');
  const days = view === 'month';
  const years = view === 'multi-year';
  const { monthTitle, weekday, weekdayName, longDate, year, month } = useMemo(
    () => ({
      monthTitle: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }),
      weekday: new Intl.DateTimeFormat(locale, { weekday: 'short' }),
      weekdayName: new Intl.DateTimeFormat(locale, { weekday: 'long' }),
      longDate: new Intl.DateTimeFormat(locale, { dateStyle: 'full' }),
      year: new Intl.DateTimeFormat(locale, { year: 'numeric' }),
      month: new Intl.DateTimeFormat(locale, { month: 'short' }),
    }),
    [locale],
  );
  // A freshly computed boundary can be the same day. Do not pull focus
  // out of the clock when the user changes only the time.
  const activeTime = active.getTime();
  useLayoutEffect(() => {
    focused.current?.focus({ preventScroll: true });
  }, [activeTime, focused, view]);

  const page = calendarPage(active, view, min, max, firstDayOfWeek(language));
  const { first, after, leading, columns, count, index, months, step } = page;
  const rows = Math.ceil((leading + count) / columns);
  function title(start: Date) {
    if (years) return year.format(start) + ' – ' + year.format(offsetMonth(start, months - 12));
    if (!days) return year.format(start);
    const text = monthTitle.format(start);
    return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
  }
  const heading = title(first);
  const action = days
    ? antLocales[language].DatePicker?.lang.yearSelect
    : t('core.form.chip-calendar.dialog-label');

  function move(day: Date) {
    setActive(clampDate(day, min, max));
  }
  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    const next = keyboardDate(active, page, event.key, event.altKey || (days && event.shiftKey));
    if (next) {
      event.preventDefault();
      move(next);
    }
  }
  // Stop at the first selectable day, unless the caller has a cheaper lookup (a full chip list).
  function canChoose(start: Date, end: Date) {
    if (available) return available(start, end);
    for (
      let day = min && start < min ? min : start;
      day < end && (!max || day <= max);
      day = offsetDay(day, 1)
    ) {
      if (allowed(day)) return true;
    }
    return false;
  }
  function cell(i: number) {
    if (i < 0 || i >= count) return <td key={i} />;
    const date = jumpTo(active, page, i);
    const start = days ? date : offsetMonth(first, i * step);
    const enabled = days ? allowed(date) : canChoose(start, offsetMonth(start, step));
    const selected = days ? dateClass(date) : '';
    const current = i === index;
    return (
      <td key={i}>
        <button
          type="button"
          className={selected || undefined}
          aria-label={days ? longDate.format(date) : years ? year.format(date) : monthTitle.format(date)}
          aria-pressed={days ? !!selected : undefined}
          aria-current={days && dayKey(date) === dayKey(today) ? 'date' : undefined}
          aria-disabled={!enabled}
          tabIndex={current ? 0 : -1}
          ref={current ? focused : undefined}
          onKeyDown={navigate}
          onClick={() => {
            if (!enabled) {
              focused.current?.focus({ preventScroll: true });
              return;
            }
            move(date);
            if (days) select(date);
            else setView(years ? 'year' : 'month');
          }}
        >
          {days ? date.getDate() : years ? year.format(date) : month.format(date)}
        </button>
      </td>
    );
  }
  return (
    <>
      <div className="sd-month__header">
        <button
          type="button"
          data-chip-calendar-previous=""
          disabled={!!min && first <= min}
          aria-label={title(offsetMonth(first, -months))}
          onClick={() => move(offsetMonth(active, -months))}
        >
          <GlyphChevronLeft aria-hidden="true" />
        </button>
        <button
          type="button"
          data-chip-calendar-period=""
          aria-describedby={hint}
          onClick={() => setView(days ? 'multi-year' : 'month')}
        >
          <span aria-live="polite" aria-atomic="true">
            {heading}
          </span>
          <GlyphChevronDown aria-hidden="true" />
        </button>
        <span className="sd-input__hidden" aria-live="polite" id={hint}>
          {action}
        </span>
        <button
          type="button"
          data-chip-calendar-next=""
          disabled={!!max && max < after}
          aria-label={title(after)}
          onClick={() => move(offsetMonth(active, months))}
        >
          <GlyphChevronRight aria-hidden="true" />
        </button>
      </div>
      <table className="sd-month__days" data-view={view} aria-label={heading}>
        {days && (
          <thead>
            <tr>
              {Array.from({ length: columns }, (_, i) => {
                const day = offsetDay(first, i - leading);
                return (
                  <th scope="col" key={i} abbr={weekdayName.format(day)}>
                    {weekday.format(day).replace(/^Th(?:ứ)? /, 'T')}
                  </th>
                );
              })}
            </tr>
          </thead>
        )}
        <tbody>
          {Array.from({ length: rows }, (_, row) => (
            <tr key={row}>{Array.from({ length: columns }, (_, i) => cell(row * columns + i - leading))}</tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
