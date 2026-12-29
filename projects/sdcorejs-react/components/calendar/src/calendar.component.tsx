// Adapted from SDCoreJS Angular v19 at 085d4788d (components/calendar/src/calendar.component), MIT.
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import { useOwn } from '../../../core/use-own.js';
import type { SdTemporalValueTransform } from '../../../forms/models/index.js';
import { SdDataState } from '../../data-state/index.js';
import { CalendarAgenda } from './calendar-agenda.js';
import { sdCalendarTitle } from './calendar-format.js';
import { CalendarGrid } from './calendar-grid.js';
import { CalendarMonth } from './calendar-month.js';
import { CalendarMessages, CalendarToolbar } from './calendar-parts.js';
import { calendarAllows } from './calendar-pipeline.js';
import { CalendarSession, type CalendarFacts } from './calendar-session.js';
import {
  calendarCanShift,
  calendarDay,
  calendarPrintHours,
  calendarZone,
  placeEvents,
  type CalendarScene,
} from './calendar-view.js';
import { SD_CALENDAR_DEFAULTS } from './calendar.configuration.js';
import type {
  SdCalendarAgendaItemContext,
  SdCalendarDateInput,
  SdCalendarDayCellContext,
  SdCalendarEvent,
  SdCalendarEventContext,
  SdCalendarHoliday,
  SdCalendarMoveError,
  SdCalendarMoveRequest,
  SdCalendarMoveSource,
  SdCalendarOption,
  SdCalendarView,
  SdCalendarVisibleRange,
  SdCalendarWorkingHours,
} from './calendar.model.js';
import {
  sdCalendarClampAgendaDays,
  sdCalendarOpensAt,
  sdCalendarVisibleDays,
  sdCalendarVisibleRange,
  type SdCalendarRangeInput,
} from './calendar.utils.js';
import { useMinute, useSchedule } from './use-schedule.js';
import { ariaName } from '../../../core/aria-name.js';

const ALL_VIEWS: readonly SdCalendarView[] = ['month', 'week', 'day', 'agenda'];
/** From this width the agenda has room for a third column. */
const WIDE = 720;

export interface SdCalendarHandle {
  /** Asks the data source again for the days on screen. A move that waits is cancelled. */
  reload(): void;
  /**
   * Moves an event as a drag does, so `onMove` decides. The answer is `true` only when it was accepted. With
   * `source: 'api'`, one occurrence of a series is moved alone, without a question.
   */
  move(
    id: string,
    to: { start: SdCalendarDateInput; end?: SdCalendarDateInput | null; allDay?: boolean },
    source?: SdCalendarMoveSource,
  ): Promise<boolean>;
}

export interface SdCalendarProps<T = unknown> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdCalendarHandle>;
  /** Where the events come from, and what the user may do. Another object loads again, so keep it stable. */
  option: SdCalendarOption<T>;
  /** One of `views`. Without it the calendar keeps its own, which starts with the week. */
  view?: SdCalendarView;
  onViewChange?: (view: SdCalendarView) => void;
  /** The day that is shown. `null` is today. Without it the calendar keeps its own, which starts today. */
  date?: SdCalendarDateInput | null;
  /** Gets `'yyyy/MM/dd'`. */
  onDateChange?: (day: string) => void;
  /** Without it the calendar keeps its own selection. */
  selectedId?: string | null;
  /** Gets `null` when the event is not loaded any more. */
  onSelectedIdChange?: (id: string | null) => void;
  /** What the switch offers, in this order. */
  views?: readonly SdCalendarView[];
  /** Minutes of one slot: 5, 10, 15, 20, 30 or 60. */
  step?: number;
  /** 0 to 6, where 0 is Sunday. */
  firstDayOfWeek?: number;
  /** Without Saturday and Sunday in the week and the month. */
  hideWeekends?: boolean;
  /** `null` shades no hours. */
  workingHours?: SdCalendarWorkingHours | null;
  holidays?: readonly SdCalendarHoliday[];
  /** The first day that can be shown and changed. */
  minDate?: SdCalendarDateInput | 'TODAY' | null;
  /** The last day that can be shown and changed. */
  maxDate?: SdCalendarDateInput | 'TODAY' | null;
  /** `'HH:mm'` at the top when the week or day opens. */
  scrollTime?: string;
  /** Days of the agenda, 1 to 62. */
  agendaDays?: number;
  /** Fades events that have ended. */
  dimPast?: boolean;
  /** How the values that the calendar gives out are written. */
  transform?: SdTemporalValueTransform;
  /** Nothing can be created, moved or selected. The user can still look around. */
  disabled?: boolean;
  /** Nothing can be created or moved. */
  readonly?: boolean;
  /** The name of the region. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string;
  onSelect?: (event: SdCalendarEvent<T>) => void;
  /** At the start, and when other days or another view are on screen. */
  onRangeChange?: (range: SdCalendarVisibleRange) => void;
  /** A move was accepted. */
  onMove?: (request: SdCalendarMoveRequest<T>) => void;
  /** A move was refused or failed. */
  onMoveError?: (error: SdCalendarMoveError<T>) => void;
  /** The data could not be loaded. */
  onLoadError?: (error: unknown) => void;
  /** The content of an event in the week and the day. */
  renderEvent?: (context: SdCalendarEventContext<T>) => ReactNode;
  /** The content of a day of the month, below its number. */
  renderDayCell?: (context: SdCalendarDayCellContext<T>) => ReactNode;
  /** A third column of the agenda, when the calendar is at least 720px wide. */
  renderAgendaItem?: (context: SdCalendarAgendaItemContext<T>) => ReactNode;
  /** In place of the text of an agenda without events. */
  renderEmpty?: (range: SdCalendarVisibleRange) => ReactNode;
}

/** Month, week, day and agenda with events that can be created, moved and resized. */
export function SdCalendar<T = unknown>(props: SdCalendarProps<T>) {
  const { ref, option, onViewChange, transform, scrollTime, autoId } = props;
  const { hideWeekends = false, dimPast = false, disabled = false, readonly = false } = props;
  const [session] = useState(() => new CalendarSession<T>());
  const host = useRef<HTMLElement>(null);
  const schedule = useSchedule(host, session, props);
  const { t, clock, configuration, formats, width, measured, compact, state, items, phase, busy, invalid } =
    schedule;
  const { now, today, date, selected, step, firstDayOfWeek, working, holidays, minDay, maxDay } = schedule;
  const wide = !!width && width >= WIDE;

  const views = props.views?.length ? props.views : ALL_VIEWS;
  const [wantedView, keepView] = useOwn<SdCalendarView>(props.view, 'week');
  const activeView = views.includes(wantedView) ? wantedView : views[0]!;
  // A week that has no room is drawn as a day, with the days of the week above it.
  const view = compact && activeView === 'week' ? 'day' : activeView;
  const timed = view === 'week' || view === 'day';

  const agendaDays = sdCalendarClampAgendaDays(props.agendaDays ?? SD_CALENDAR_DEFAULTS.agendaDays);
  const input = useMemo<SdCalendarRangeInput>(
    () => ({ view, date, firstDayOfWeek, hideWeekends, agendaDays }),
    [view, date, firstDayOfWeek, hideWeekends, agendaDays],
  );
  const { from, to } = sdCalendarVisibleRange(input);
  // The same object for another day of the same week, so that it does not load again.
  const range = useMemo<SdCalendarVisibleRange>(() => ({ view, from, to }), [view, from, to]);
  const days = useMemo(() => sdCalendarVisibleDays(input), [input]);

  const locked = disabled || readonly || busy || phase === 'error' || invalid;
  const { placed, unreadable } = useMemo(
    () => placeEvents(items, state.moving, clock),
    [items, state.moving, clock],
  );
  const dimBefore = dimPast ? now : null;
  const root = autoId && 'components-calendar-' + autoId;
  const scene = useMemo<CalendarScene<T>>(
    () => ({
      t,
      clock,
      formats,
      transform,
      view,
      days,
      placed: placed.filter(({ placement }) => placement.lastDay >= from && placement.firstDay <= to),
      today,
      dimBefore,
      minDay,
      maxDay,
      working,
      holidays,
      movable: (event) => !!option.move && !locked && calendarAllows(option.move.movable, event),
      autoId: root,
    }),
    // prettier-ignore
    [
      t, clock, formats, transform, view, days, placed, from, to, today, dimBefore,
      minDay, maxDay, working, holidays, option, locked, root,
    ],
  );

  const kind = view === 'month' || (compact && view === 'day') ? 'month' : view === 'agenda' ? 'range' : view;
  const title = sdCalendarTitle(kind, { anchor: date, from, to }, formats, t);

  const canShift = (direction: 1 | -1) => calendarCanShift(input, direction, minDay, maxDay);
  const facts: CalendarFacts<T> = {
    ...{
      option,
      clock,
      formats,
      t,
      transform,
      view,
      input,
      range,
      days,
      title,
      minDay,
      maxDay,
      step,
      working,
    },
    ...{ locked, disabled, placed, canShift },
    opensAt: sdCalendarOpensAt(scrollTime, configuration, working, days),
    setDate: schedule.setDate,
    setSelected: schedule.setSelected,
    setView: (next) => {
      if (next === wantedView) return;
      keepView(next);
      onViewChange?.(next);
    },
    onSelect: props.onSelect,
    onRangeChange: props.onRangeChange,
    onMove: props.onMove,
    onMoveError: props.onMoveError,
    onLoadError: props.onLoadError,
  };
  useLayoutEffect(() => session.connect(facts, host.current));
  // The working day comes to the top when a time grid opens, and not with every week.
  useLayoutEffect(() => {
    if (timed && measured) session.scrollToStart();
  }, [session, timed, measured]);
  useEffect(() => {
    if (measured) session.show(option, range);
  }, [session, option, range, measured]);
  useMinute(session, timed && days.includes(today));

  useEffect(() => {
    for (const id of unreadable)
      session.warn(
        `The event "${id}" has a date that cannot be read, or no end after its start. It is not shown.`,
      );
  }, [session, unreadable]);
  useImperativeHandle(
    ref,
    () => ({
      reload: () => session.reload(),
      move: (id, to, source = 'api') => session.move(id, to, source),
    }),
    [session],
  );

  const strip =
    compact && activeView === 'week'
      ? sdCalendarVisibleDays({ ...input, view: 'week' }).map((day) => ({
          ...calendarDay(scene, day),
          current: day === date,
          busy: placed.some(({ placement }) => placement.firstDay <= day && placement.lastDay >= day),
        }))
      : [];
  const label = ariaName(props) || t('core.component.calendar.label');
  const shared = { scene, session, state, selected, disabled, busy, title };

  return (
    <section
      ref={host}
      className="sd-calendar-frame sd-calendar"
      aria-label={label}
      data-autoid={root}
      data-compact={compact || undefined}
      data-view={activeView}
      data-display={view}
      data-from={from}
      data-to={to}
    >
      <CalendarToolbar
        session={session}
        title={title}
        views={compact ? views.filter((name) => name !== 'week') : views}
        view={view}
        canShift={canShift}
        count={agendaDays}
        autoId={root}
      />
      <CalendarMessages
        session={session}
        busy={busy}
        failed={phase === 'error'}
        failure={state.failure}
        announcement={schedule.announcement}
        label={label}
        autoId={root}
      />
      {strip.length > 0 && (
        <div className="sd-calendar__strip" onPointerDown={(event) => session.pressStrip(event)}>
          {strip.map((day) => (
            <button
              key={day.day}
              type="button"
              className="sd-calendar__strip-day"
              data-date={day.day}
              data-today={day.today || undefined}
              data-busy={day.busy || undefined}
              aria-current={day.current ? 'date' : undefined}
              aria-label={day.label}
              onClick={() => session.goTo(day.day)}
            >
              <span className="sd-calendar__strip-weekday">{day.weekday}</span>
              <span className="sd-calendar__strip-number">{day.number}</span>
              <span className="sd-calendar__strip-dot" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
      {invalid ? (
        <div className="sd-calendar__invalid">
          <SdDataState state="error" compact title={t('core.component.calendar.invalid-data')} />
        </div>
      ) : timed ? (
        <CalendarGrid
          {...shared}
          days={days.map((day) => calendarDay(scene, day))}
          skeleton={schedule.skeleton}
          canCreate={!!option.create && !locked}
          step={step}
          nowMinutes={schedule.minutes}
          zone={calendarZone(clock, now)}
          print={calendarPrintHours(working, days)}
          renderEvent={props.renderEvent}
        />
      ) : view === 'month' ? (
        <CalendarMonth {...shared} input={input} compact={compact} renderDayCell={props.renderDayCell} />
      ) : (
        <CalendarAgenda
          {...shared}
          empty={props.renderEmpty?.(range)}
          renderAgendaItem={wide ? props.renderAgendaItem : undefined}
        />
      )}
    </section>
  );
}
