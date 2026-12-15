import { useLayoutEffect, useMemo, type RefObject, type KeyboardEvent } from 'react';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import { useSdI18n } from '../../../core/index.js';
import { dayKey, offsetDay, offsetMonth } from './chip-calendar.adapter.js';

interface MonthProps {
  focused: RefObject<HTMLButtonElement | null>;
  active: Date;
  setActive: (day: Date) => void;
  today: Date;
  chosen: ReadonlySet<string>;
  allowed: (day: Date) => boolean;
  select: (day: Date) => void;
  min: Date | null;
  max: Date | null;
}
const mondayIndex = (date: Date) => (date.getDay() + 6) % 7;

export function MonthGrid({
  focused,
  active,
  setActive,
  today,
  chosen,
  allowed,
  select,
  min,
  max,
}: MonthProps) {
  const { locale } = useSdI18n();
  const [monthTitle, weekday, longDate] = useMemo(
    () =>
      [
        new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }),
        new Intl.DateTimeFormat(locale, { weekday: 'short' }),
        new Intl.DateTimeFormat(locale, { dateStyle: 'full' }),
      ] as const,
    [locale],
  );
  useLayoutEffect(() => {
    focused.current?.focus({ preventScroll: true });
  }, [active, focused]);
  const period = monthTitle.format(active);
  const heading = period.charAt(0).toLocaleUpperCase(locale) + period.slice(1);
  const first = offsetDay(active, 1 - active.getDate());
  const last = offsetDay(offsetMonth(first, 1), -1);
  const start = offsetDay(first, -mondayIndex(first));
  const weeks = Math.ceil((mondayIndex(first) + last.getDate()) / 7);
  const previous = offsetMonth(active, -1),
    next = offsetMonth(active, 1);
  const atMin = !!min && first <= min;
  const atMax = !!max && last >= max;
  function move(day: Date) {
    if (min && day < min) setActive(min);
    else if (max && day > max) setActive(max);
    else setActive(day);
  }
  function navigate(e: KeyboardEvent<HTMLButtonElement>, date: Date) {
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -mondayIndex(date),
      End: 6 - mondayIndex(date),
    };
    const delta = offsets[e.key];
    if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault();
      move(offsetMonth(date, (e.key === 'PageUp' ? -1 : 1) * (e.shiftKey ? 12 : 1)));
    } else if (typeof delta === 'number') {
      e.preventDefault();
      move(offsetDay(date, delta));
    }
  }
  return (
    <>
      <div className="sd-month__header">
        <button
          type="button"
          disabled={atMin}
          aria-label={monthTitle.format(previous)}
          onClick={() => move(previous)}
        >
          <LeftOutlined aria-hidden="true" />
        </button>
        <strong aria-live="polite">{heading}</strong>
        <button
          type="button"
          disabled={atMax}
          aria-label={monthTitle.format(next)}
          onClick={() => move(next)}
        >
          <RightOutlined aria-hidden="true" />
        </button>
      </div>
      <table className="sd-month__days" aria-label={heading}>
        <thead>
          <tr>
            {Array.from({ length: 7 }, (_, i) => (
              <th scope="col" key={i}>
                {weekday.format(offsetDay(start, i))}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: weeks }, (_, week) => (
            <tr key={week}>
              {Array.from({ length: 7 }, (_, i) => {
                const date = offsetDay(start, week * 7 + i);
                if (date.getMonth() !== active.getMonth()) return <td key={i} />;
                const key = dayKey(date);
                const current = date.getDate() === active.getDate();
                const enabled = allowed(date);
                return (
                  <td key={i}>
                    <button
                      type="button"
                      aria-label={longDate.format(date)}
                      aria-pressed={chosen.has(key)}
                      aria-current={key === dayKey(today) ? 'date' : undefined}
                      aria-disabled={!enabled}
                      tabIndex={current ? 0 : -1}
                      ref={current ? focused : undefined}
                      onKeyDown={(e) => navigate(e, date)}
                      onClick={() => {
                        setActive(date);
                        if (enabled) select(date);
                      }}
                    >
                      {date.getDate()}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
