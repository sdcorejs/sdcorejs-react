// Adapted from SDCoreJS Angular v19 at 085d4788d (components/calendar/src/calendar.component.html), MIT.
import { useEffect, useId, useMemo, useRef, type ReactNode } from 'react';
import { allowTouchDrag } from '../../../core/pointer.js';
import {
  CalendarClip,
  CalendarDot,
  CalendarName,
  CalendarRepeat,
  CalendarSync,
  calendarItemData,
  calendarStyle,
} from './calendar-parts.js';
import { calendarSlotLabel, type CalendarSession, type CalendarSessionState } from './calendar-session.js';
import {
  calendarBars,
  calendarBlocks,
  type CalendarBar,
  type CalendarBlock,
  type CalendarDay,
  type CalendarScene,
} from './calendar-view.js';
import type { SdCalendarEventContext } from './calendar.model.js';
import { sdCalendarClockText as clockText } from './calendar.utils.js';

const HOURS = Array.from({ length: 23 }, (_, index) => index + 1);
/** Where the first load draws gray blocks: the column, the first minute and the length. */
const SKELETON = [
  [0, 540, 60],
  [1, 600, 90],
  [2, 480, 45],
  [3, 780, 120],
  [4, 570, 60],
] as const;
const hours = (minutes: number) => `calc(var(--sd-calendar-hour) * ${minutes / 60})`;
/** A block leaves a gap below it, and stays large enough to press. */
const blockHeight = (minutes: number) => `max(calc(var(--sd-calendar-hour) * ${minutes / 60} - 2px), 16px)`;

export interface CalendarViewProps<T> {
  scene: CalendarScene<T>;
  session: CalendarSession<T>;
  state: CalendarSessionState;
  selected: string | null;
  disabled: boolean;
  busy: boolean;
  title: string;
}

export function CalendarGrid<T>({
  scene,
  session,
  state,
  selected,
  disabled,
  busy,
  title,
  days,
  skeleton,
  canCreate,
  step,
  nowMinutes,
  zone,
  print,
  renderEvent,
}: CalendarViewProps<T> & {
  days: readonly CalendarDay[];
  skeleton: boolean;
  canCreate: boolean;
  step: number;
  nowMinutes: number;
  zone: string;
  print: { start: number; hours: number };
  renderEvent?: (context: SdCalendarEventContext<T>) => ReactNode;
}) {
  const { t, view } = scene;
  const id = useId();
  const blocks = useMemo(() => calendarBlocks(scene), [scene]);
  const allDay = useMemo(() => calendarBars(scene), [scene]);
  const columns = useRef<HTMLDivElement>(null);
  useEffect(() => (columns.current ? allowTouchDrag(columns.current) : undefined), []);
  const { cursor, ghost, proposal, resize } = state;
  const failed = state.failure?.id ?? null;
  const gridHelp = id + 'grid';
  const eventHelp = id + 'event';
  const cursorShown = cursor !== null && scene.days.includes(cursor.day);

  const more = (count: number, day: CalendarDay) => {
    const short = t('core.component.calendar.more-short', { count });
    const long = t('core.component.calendar.more', { count });
    // The visible text comes first in the name.
    return `${long.startsWith(short) ? long : `${short}, ${long}`}, ${day.label}`;
  };
  const press = {
    role: 'button',
    tabIndex: disabled ? -1 : 0,
    'aria-describedby': eventHelp,
  } as const;
  const bar = (item: CalendarBar<T>) => (
    <div
      key={item.key}
      {...press}
      {...calendarItemData(item, selected, failed)}
      className="sd-calendar__bar"
      data-clipped-start={item.clippedStart || undefined}
      data-clipped-end={item.clippedEnd || undefined}
      style={calendarStyle({
        '--sd-calendar-event-color': item.customColor,
        gridColumn: `${item.from + 1} / ${item.to + 2}`,
        gridRow: item.row + 1,
      })}
      onClick={() => session.select(item.event)}
      onKeyDown={(event) => session.itemKey(event, item)}
    >
      {item.clippedStart && <CalendarClip side="start" />}
      <CalendarDot />
      {item.recurring && <CalendarRepeat />}
      <CalendarName>{item.label}</CalendarName>
      <span className="sd-calendar__bar-title" aria-hidden="true">
        {item.text}
      </span>
      {item.saving && <CalendarSync />}
      {view === 'day' && item.span && (
        <span className="sd-calendar__bar-span" aria-hidden="true">
          {item.span}
        </span>
      )}
      {item.clippedEnd && <CalendarClip side="end" />}
    </div>
  );
  const block = (item: CalendarBlock<T>) => {
    const { startMinutes, endMinutes } = item.placement;
    const end = resize?.id === item.key ? resize.end : endMinutes;
    const small = item.size === 'sm' || item.size === 'xs';
    return (
      <div
        key={item.key}
        {...press}
        {...calendarItemData(item, selected, failed)}
        className="sd-calendar__event"
        data-size={item.size}
        data-dragging={proposal?.id === item.key || undefined}
        data-movable={item.movable || undefined}
        style={calendarStyle({
          '--sd-calendar-event-color': item.customColor,
          '--sd-calendar-column': item.column,
          '--sd-calendar-columns': item.columns,
          top: `calc(${hours(startMinutes)} + 1px)`,
          height: blockHeight(end - startMinutes),
        })}
        onPointerDown={(event) => session.pressItem(event, item)}
        onClick={() => session.select(item.event)}
        onKeyDown={(event) => session.itemKey(event, item)}
      >
        <CalendarDot />
        <CalendarName>{item.label}</CalendarName>
        <div className="sd-calendar__event-content" aria-hidden="true">
          {renderEvent ? (
            renderEvent(item.context)
          ) : (
            <>
              <span className="sd-calendar__event-title">
                {item.recurring && <CalendarRepeat />}
                {item.event.title}
                {small && <span>{', ' + clockText(startMinutes)}</span>}
              </span>
              {!small && (
                <span className="sd-calendar__event-time">
                  {clockText(startMinutes)} – {clockText(end)}
                </span>
              )}
            </>
          )}
        </div>
        {item.saving && <CalendarSync />}
        {item.movable && (
          <div
            className="sd-calendar__resize"
            data-resize-handle=""
            aria-hidden="true"
            onPointerDown={(event) => {
              event.stopPropagation();
              session.pressEdge(event, item);
            }}
            // The end of a resize is not a click on the block.
            onClick={(event) => event.stopPropagation()}
          />
        )}
      </div>
    );
  };

  return (
    <div
      className="sd-calendar__scroller"
      data-region="scroller"
      style={calendarStyle({
        '--sd-calendar-days': days.length,
        '--sd-calendar-print-start': print.start,
        '--sd-calendar-print-hours': print.hours,
      })}
    >
      <span className="sd-calendar__hidden" id={gridHelp}>
        {t('core.component.calendar.grid-instructions')}
      </span>
      <span className="sd-calendar__hidden" id={eventHelp}>
        {t('core.component.calendar.event-instructions')}
      </span>
      <div className="sd-calendar__head" data-head="">
        {view === 'week' && (
          <div className="sd-calendar__day-headers">
            <div className="sd-calendar__corner" data-zone="">
              {zone}
            </div>
            {days.map((day) => (
              <div
                key={day.day}
                className="sd-calendar__day-header"
                data-date={day.day}
                data-today={day.today || undefined}
              >
                <span className="sd-calendar__weekday">{day.weekday}</span>
                <button
                  type="button"
                  className="sd-calendar__day-number"
                  aria-current={day.today ? 'date' : undefined}
                  onClick={() => session.goTo(day.day, 'day')}
                >
                  <CalendarName>{day.label}</CalendarName>
                  <span aria-hidden="true">{day.number}</span>
                </button>
                {day.holiday && (
                  <span
                    className="sd-calendar__holiday"
                    data-holiday={day.holiday.type}
                    title={day.holiday.label}
                  >
                    {day.holiday.label}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
        <div className="sd-calendar__all-day">
          <div className="sd-calendar__all-day-label">
            {view === 'day' && (
              <span className="sd-calendar__zone" data-zone="">
                {zone}
              </span>
            )}
            {t('core.component.calendar.all-day')}
          </div>
          <div className="sd-calendar__all-day-grid">
            {allDay.bars.map(bar)}
            {allDay.more.map((count, index) => {
              const day = days[index]!;
              return count ? (
                <button
                  key={day.day}
                  type="button"
                  className="sd-calendar__more"
                  data-date={day.day}
                  style={{ gridColumn: index + 1, gridRow: allDay.rows + 1 }}
                  aria-label={more(count, day)}
                  onClick={() => session.goTo(day.day, 'day')}
                >
                  {t('core.component.calendar.more-short', { count })}
                </button>
              ) : null;
            })}
          </div>
        </div>
      </div>
      <div className="sd-calendar__body">
        <div className="sd-calendar__gutter" aria-hidden="true">
          {HOURS.map((hour) => (
            <span key={hour} className="sd-calendar__hour" style={{ top: hours(hour * 60) }}>
              {clockText(hour * 60)}
            </span>
          ))}
        </div>
        <div
          ref={columns}
          className="sd-calendar__columns"
          data-region="time-grid"
          data-create={canCreate || undefined}
          data-blocked={ghost?.blocked || undefined}
          role="group"
          tabIndex={0}
          aria-label={title}
          aria-describedby={gridHelp}
          aria-activedescendant={cursorShown ? id + 'cursor' : undefined}
          aria-busy={busy || undefined}
          aria-disabled={disabled || undefined}
          onFocus={(event) => {
            if (event.target === event.currentTarget) session.focusGrid();
          }}
          onKeyDown={(event) => {
            if (event.target === event.currentTarget) session.gridKey(event);
          }}
          onPointerDown={(event) => session.pressGrid(event, canCreate)}
        >
          {days.map((day, column) => (
            <div
              key={day.day}
              className="sd-calendar__column"
              data-day-column=""
              data-date={day.day}
              data-today={day.today || undefined}
              data-off={day.off || undefined}
              data-out-of-range={day.outOfRange || undefined}
            >
              {day.offSegments.map(({ start, end }) => (
                <div
                  key={start}
                  className="sd-calendar__off"
                  aria-hidden="true"
                  style={{ top: hours(start), height: hours(end - start) }}
                />
              ))}
              {skeleton &&
                SKELETON.filter(([at]) => at === column).map(([at, start, length]) => (
                  <div
                    key={at}
                    className="sd-calendar__skeleton"
                    aria-hidden="true"
                    style={{ top: hours(start), height: blockHeight(length) }}
                  />
                ))}
              {cursor?.day === day.day && (
                <div
                  className="sd-calendar__cursor"
                  id={id + 'cursor'}
                  role="img"
                  aria-label={calendarSlotLabel(t, scene.formats, cursor.day, cursor.minutes)}
                  style={{ top: hours(cursor.minutes), height: hours(step) }}
                >
                  {clockText(cursor.minutes)}
                </div>
              )}
              {blocks.get(day.day)?.map(block)}
              {ghost?.day === day.day && (
                <div
                  className="sd-calendar__ghost"
                  aria-hidden="true"
                  data-pending={ghost.pending || undefined}
                  data-blocked={ghost.blocked || undefined}
                  style={{ top: hours(ghost.start), height: blockHeight(ghost.end - ghost.start) }}
                >
                  <span className="sd-calendar__event-title">{t('core.component.calendar.new-event')}</span>
                  <span className="sd-calendar__event-time">
                    {clockText(ghost.start)} – {clockText(ghost.end)}
                  </span>
                  {ghost.pending && <CalendarSync />}
                </div>
              )}
              {proposal?.day === day.day && !proposal.outside && (
                <div
                  className="sd-calendar__proposal"
                  aria-hidden="true"
                  data-color={proposal.color}
                  style={calendarStyle({
                    '--sd-calendar-event-color': proposal.customColor,
                    top: hours(proposal.start),
                    height: blockHeight(proposal.end - proposal.start),
                  })}
                >
                  <CalendarDot />
                  <div className="sd-calendar__event-content">
                    <span className="sd-calendar__event-title">{proposal.title}</span>
                    <span className="sd-calendar__event-time">
                      {clockText(proposal.start)} – {clockText(proposal.end)}
                    </span>
                  </div>
                </div>
              )}
              {day.today && (
                <div className="sd-calendar__now" aria-hidden="true" style={{ top: hours(nowMinutes) }} />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
