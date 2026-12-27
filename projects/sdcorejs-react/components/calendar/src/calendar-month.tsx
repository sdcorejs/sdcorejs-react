// Adapted from SDCoreJS Angular v19 at 085d4788d (components/calendar/src/calendar.component.html), MIT.
import { useMemo, type ReactNode } from 'react';
import { CalendarDot, CalendarName, calendarStyle } from './calendar-parts.js';
import type { CalendarViewProps } from './calendar-grid.js';
import { calendarMonth, type CalendarCell, type CalendarLine } from './calendar-view.js';
import type { SdCalendarDayCellContext } from './calendar.model.js';
import type { SdCalendarRangeInput } from './calendar.utils.js';

export function CalendarMonth<T>({
  scene,
  session,
  state,
  selected,
  disabled,
  busy,
  title,
  input,
  compact,
  renderDayCell,
}: CalendarViewProps<T> & {
  input: SdCalendarRangeInput;
  compact: boolean;
  renderDayCell?: (context: SdCalendarDayCellContext<T>) => ReactNode;
}) {
  const { t, days } = scene;
  const weeks = useMemo(() => calendarMonth(scene, input), [scene, input]);
  /** The one cell that Tab goes to. */
  const focus = [state.cell, input.date].find((day) => day && days.includes(day)) ?? days[0];

  const line = ({ key, item, bar, titled, joinStart, joinEnd, text }: CalendarLine<T>) =>
    item ? (
      // The keys are on the cell, which opens the day with every event of it.
      <div
        key={key}
        className="sd-calendar__chip"
        data-bar={bar || undefined}
        data-event-id={key}
        data-autoid={item.autoId}
        data-color={item.color}
        data-past={item.past || undefined}
        data-selected={key === selected || undefined}
        data-join-start={joinStart || undefined}
        data-join-end={joinEnd || undefined}
        title={item.label}
        style={calendarStyle({ '--sd-calendar-event-color': item.customColor })}
        onClick={(event) => {
          event.stopPropagation();
          session.select(item.event);
        }}
      >
        {titled && (
          <>
            <CalendarDot />
            <span className="sd-calendar__chip-text">{text}</span>
          </>
        )}
      </div>
    ) : (
      <div key={key} className="sd-calendar__chip" aria-hidden="true" />
    );
  const content = ({ day, lines, more, dots, context }: CalendarCell<T>) => {
    if (compact)
      return (
        <div className="sd-calendar__cell-dots" aria-hidden="true">
          {dots.map(({ color, customColor }) => (
            <span
              key={customColor ?? color}
              className="sd-calendar__cell-dot"
              data-color={color}
              style={calendarStyle({ '--sd-calendar-event-color': customColor })}
            />
          ))}
        </div>
      );
    if (renderDayCell) return renderDayCell(context);
    return (
      <>
        {lines.map(line)}
        {more > 0 && (
          <button
            type="button"
            className="sd-calendar__month-more"
            tabIndex={-1}
            data-date={day.day}
            onClick={(event) => {
              event.stopPropagation();
              session.goTo(day.day, 'day');
            }}
          >
            {t('core.component.calendar.more', { count: more })}
          </button>
        )}
      </>
    );
  };

  return (
    <div
      className="sd-calendar__month"
      role="grid"
      aria-label={title}
      aria-busy={busy || undefined}
      aria-disabled={disabled || undefined}
      style={calendarStyle({ '--sd-calendar-month-columns': weeks[0]?.length })}
    >
      <div className="sd-calendar__month-head" role="row">
        {weeks[0]?.map(({ day }) => (
          <div key={day.day} className="sd-calendar__month-weekday" role="columnheader">
            {day.weekday}
          </div>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week[0]!.day.day} className="sd-calendar__month-row" role="row">
          {week.map((cell) => {
            const { day, inMonth, label } = cell;
            return (
              <div
                key={day.day}
                className="sd-calendar__cell"
                role="gridcell"
                tabIndex={day.day === focus ? 0 : -1}
                aria-current={day.today ? 'date' : undefined}
                data-date={day.day}
                data-today={day.today || undefined}
                data-off={day.off || undefined}
                data-out-of-month={!inMonth || undefined}
                data-out-of-range={day.outOfRange || undefined}
                onClick={() => session.goTo(day.day, 'day')}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget) return;
                  session.cellKey(
                    event,
                    day.day,
                    week.map((each) => each.day.day),
                  );
                }}
              >
                <div className="sd-calendar__cell-head">
                  <CalendarName>{label}</CalendarName>
                  <span className="sd-calendar__cell-number" aria-hidden="true">
                    {day.number}
                  </span>
                  {!compact && day.holiday && (
                    <span
                      className="sd-calendar__cell-holiday"
                      data-holiday={day.holiday.type}
                      title={day.holiday.label}
                    >
                      {day.holiday.label}
                    </span>
                  )}
                </div>
                {content(cell)}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
