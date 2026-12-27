// Adapted from SDCoreJS Angular v19 at 085d4788d (components/calendar/src/calendar.component.html), MIT.
import { useMemo, type ReactNode } from 'react';
import { GlyphCalendarCheck } from '../../icon/src/lucide.js';
import type { CalendarViewProps } from './calendar-grid.js';
import {
  CalendarDot,
  CalendarName,
  CalendarRepeat,
  calendarItemData,
  calendarStyle,
} from './calendar-parts.js';
import { calendarAgenda } from './calendar-view.js';
import type { SdCalendarAgendaItemContext } from './calendar.model.js';

export function CalendarAgenda<T>({
  scene,
  session,
  state,
  selected,
  disabled,
  busy,
  empty,
  renderAgendaItem,
}: Omit<CalendarViewProps<T>, 'title'> & {
  empty: ReactNode;
  /** Only given when there is room for a third column. */
  renderAgendaItem?: (context: SdCalendarAgendaItemContext<T>) => ReactNode;
}) {
  const { t, days } = scene;
  const groups = useMemo(() => calendarAgenda(scene), [scene]);
  return (
    <div className="sd-calendar__agenda" aria-busy={busy || undefined}>
      {groups.map(({ day, heading, rows }) => (
        <div
          key={day.day}
          className="sd-calendar__agenda-day"
          role="group"
          data-agenda-day=""
          data-date={day.day}
          aria-label={heading}
        >
          <div className="sd-calendar__agenda-heading" data-today={day.today || undefined}>
            <span>{heading}</span>
            {day.today && (
              <span className="sd-calendar__agenda-today">{t('core.component.calendar.today')}</span>
            )}
            {day.holiday && (
              <span className="sd-calendar__agenda-holiday" data-holiday={day.holiday.type}>
                {day.holiday.label}
              </span>
            )}
          </div>
          <div className="sd-calendar__agenda-rows">
            {rows.map((row) => (
              <div
                key={row.key}
                {...calendarItemData(row, selected, state.failure?.id ?? null)}
                className="sd-calendar__agenda-row"
                role="button"
                tabIndex={disabled ? -1 : 0}
                data-columns={renderAgendaItem ? 3 : undefined}
                style={calendarStyle({ '--sd-calendar-event-color': row.customColor })}
                onClick={() => session.select(row.event)}
                onKeyDown={(event) => session.itemKey(event, row)}
              >
                <CalendarName>{row.label}</CalendarName>
                <span className="sd-calendar__agenda-time" aria-hidden="true">
                  {row.time}
                </span>
                <span className="sd-calendar__agenda-title" aria-hidden="true">
                  <CalendarDot />
                  <span className="sd-calendar__agenda-text">{row.event.title}</span>
                  {row.recurring && <CalendarRepeat />}
                </span>
                {renderAgendaItem && (
                  <span className="sd-calendar__agenda-place">{renderAgendaItem(row.context)}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
      {!groups.length &&
        !busy &&
        (empty ?? (
          <div className="sd-calendar__empty">
            <span className="sd-calendar__empty-icon">
              <GlyphCalendarCheck />
            </span>
            <div>{t('core.component.calendar.empty-agenda', { count: days.length })}</div>
          </div>
        ))}
    </div>
  );
}
