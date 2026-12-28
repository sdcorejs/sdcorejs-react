// Adapted from SDCoreJS Angular v19 at 085d4788d (components/scheduler/src/scheduler.component), MIT.
import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import { allowTouchDrag } from '../../../core/pointer.js';
import { useOwn } from '../../../core/use-own.js';
import type { SdTemporalValueTransform } from '../../../forms/models/index.js';
import { sdCalendarDateText, sdCalendarTitle } from '../../calendar/src/calendar-format.js';
import {
  CalendarMessages,
  CalendarName,
  CalendarToolbar,
  calendarStyle,
} from '../../calendar/src/calendar-parts.js';
import { calendarAllows } from '../../calendar/src/calendar-pipeline.js';
import type {
  SdCalendarDateInput,
  SdCalendarHoliday,
  SdCalendarMoveSource,
  SdCalendarWorkingHours,
} from '../../calendar/src/calendar.model.js';
import {
  sdCalendarBrokenWeekdays,
  sdCalendarClockText,
  sdCalendarDaysBetween,
  sdCalendarInvalidItems,
  sdCalendarShiftDate,
  sdCalendarTimeToMinutes,
  sdCalendarWeekday,
  sdCalendarWorkingRanges,
  type SdCalendarRangeInput,
} from '../../calendar/src/calendar.utils.js';
import { useMinute, useSchedule } from '../../calendar/src/use-schedule.js';
import { SdDataState } from '../../data-state/index.js';
import { GlyphCalendar } from '../../icon/src/lucide.js';
import { SCHEDULER_SKELETON_ROWS, SchedulerGroup, SchedulerResource } from './scheduler-rows.js';
import { SchedulerSession, type SchedulerFacts } from './scheduler-session.js';
import {
  placeSchedulerEvents,
  schedulerDay,
  schedulerHours,
  schedulerHoursOf,
  schedulerRows,
  schedulerSizes,
  type SchedulerPlaced,
  type SchedulerScene,
} from './scheduler-view.js';
import type {
  SdSchedulerCellContext,
  SdSchedulerCellSelect,
  SdSchedulerCellView,
  SdSchedulerEvent,
  SdSchedulerEventContext,
  SdSchedulerMoveError,
  SdSchedulerMoveRequest,
  SdSchedulerOption,
  SdSchedulerResource,
  SdSchedulerResourceContext,
  SdSchedulerView,
  SdSchedulerVisibleRange,
} from './scheduler.model.js';
import { sdSchedulerColumns, sdSchedulerVisibleDays, sdSchedulerVisibleRange } from './scheduler.utils.js';
import { ariaName } from '../../../core/aria-name.js';

const ALL_VIEWS: readonly SdSchedulerView[] = ['day', 'week', 'month'];
const CELL_VIEWS: readonly SdSchedulerCellView[] = ['week', 'month'];
const HOURS = Array.from({ length: 24 }, (_, hour) => hour * 60);

export interface SdSchedulerHandle {
  /** Asks the data source again for the days on screen. A move that waits is cancelled. */
  reload(): void;
  /**
   * Moves an event as a drag does, so `onMove` decides. The answer is `true` only when it was accepted. Without
   * `resourceId` the event stays where it is. With `source: 'api'`, one occurrence of a series is moved alone,
   * without a question.
   */
  move(
    id: string,
    to: {
      start: SdCalendarDateInput;
      end?: SdCalendarDateInput | null;
      allDay?: boolean;
      resourceId?: string;
    },
    source?: SdCalendarMoveSource,
  ): Promise<boolean>;
}

export interface SdSchedulerProps<T = unknown, R = unknown> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdSchedulerHandle>;
  /** Where the events come from, and what the user may do. Another object loads again, so keep it stable. */
  option: SdSchedulerOption<T, R>;
  /** The rows, in this order. Another list of ids loads again. */
  resources: readonly SdSchedulerResource<R>[];
  /** One of `views`. Without it the scheduler keeps its own, which starts with the day. */
  view?: SdSchedulerView;
  onViewChange?: (view: SdSchedulerView) => void;
  /** The day that is shown. `null` is today. Without it the scheduler keeps its own, which starts today. */
  date?: SdCalendarDateInput | null;
  /** Gets `'yyyy/MM/dd'`. */
  onDateChange?: (day: string) => void;
  /** Without it the scheduler keeps its own selection. */
  selectedId?: string | null;
  /** Gets `null` when the event is not loaded any more. */
  onSelectedIdChange?: (id: string | null) => void;
  /** What the switch offers, in this order. */
  views?: readonly SdSchedulerView[];
  /** The heading of the resources. */
  resourceLabel?: string;
  /** Minutes of one slot of the day: 5, 10, 15, 20, 30 or 60. */
  step?: number;
  /** 0 to 6, where 0 is Sunday. */
  firstDayOfWeek?: number;
  /** Without Saturday and Sunday in the week and the month. */
  hideWeekends?: boolean;
  /** `null` shades no hours. A resource can have its own. */
  workingHours?: SdCalendarWorkingHours | null;
  holidays?: readonly SdCalendarHoliday[];
  /** The first day that can be shown and changed. */
  minDate?: SdCalendarDateInput | 'TODAY' | null;
  /** The last day that can be shown and changed. */
  maxDate?: SdCalendarDateInput | 'TODAY' | null;
  /** `'HH:mm'` at the start when the day opens. */
  scrollTime?: string;
  /** Fades events that have ended. */
  dimPast?: boolean;
  /** How the values that the scheduler gives out are written. */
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
  onSelect?: (event: SdSchedulerEvent<T>) => void;
  /** At the start, and when other days or another view are on screen. */
  onRangeChange?: (range: SdSchedulerVisibleRange) => void;
  /** A move was accepted. */
  onMove?: (request: SdSchedulerMoveRequest<T, R>) => void;
  /** A move was refused or failed. */
  onMoveError?: (error: SdSchedulerMoveError<T, R>) => void;
  /** The data could not be loaded. */
  onLoadError?: (error: unknown) => void;
  /** With `renderCell`: a cell that has events was chosen. */
  onCellSelect?: (cell: SdSchedulerCellSelect<T, R>) => void;
  /** The content of an event. */
  renderEvent?: (context: SdSchedulerEventContext<T, R>) => ReactNode;
  /** The content of the heading of a row. */
  renderResource?: (context: SdSchedulerResourceContext<R>) => ReactNode;
  /** One cell for each resource and day in place of the events, such as a time sheet. Nothing can be moved then. */
  renderCell?: (context: SdSchedulerCellContext<T, R>) => ReactNode;
  /** The views that `renderCell` is for. */
  cellViews?: readonly SdSchedulerCellView[];
  /** In place of the text when there are no resources. */
  renderEmpty?: (range: SdSchedulerVisibleRange) => ReactNode;
}

/** One row for each resource, with the hours of a day or the days of a week or a month beside it. */
export function SdScheduler<T = unknown, R = unknown>(props: SdSchedulerProps<T, R>) {
  const {
    ref,
    option,
    resources,
    onViewChange,
    transform,
    autoId,
    renderCell,
    cellViews = CELL_VIEWS,
  } = props;
  const { hideWeekends = false, dimPast = false, disabled = false, readonly = false } = props;
  const id = useId();
  const [session] = useState(() => new SchedulerSession<T, R>());
  const host = useRef<HTMLElement>(null);
  const schedule = useSchedule(host, session, props);
  const { t, clock, configuration, formats, width, measured, compact, state, items, phase, busy } = schedule;
  const { now, today, date, selected, step, firstDayOfWeek, working, holidays, minDay, maxDay } = schedule;

  const views = props.views?.length ? props.views : ALL_VIEWS;
  const [wantedView, keepView] = useOwn<SdSchedulerView>(props.view, 'day');
  const view = views.includes(wantedView) ? wantedView : views[0]!;
  const byDay = view === 'day';
  const { from, to } = sdSchedulerVisibleRange(view, date, firstDayOfWeek);
  // The same object for another day of the same week, so that it does not load again.
  const range = useMemo<SdSchedulerVisibleRange>(() => ({ from, to, view }), [from, to, view]);
  const columns = useMemo(
    () => sdSchedulerColumns(sdCalendarDaysBetween(from, to), view, hideWeekends),
    [from, to, view, hideWeekends],
  );
  const input: SdCalendarRangeInput = { view, date, firstDayOfWeek, hideWeekends: false, agendaDays: 1 };
  const canShift = (direction: 1 | -1) => {
    const beside = sdSchedulerVisibleRange(view, sdCalendarShiftDate(input, direction), firstDayOfWeek);
    return direction < 0 ? !minDay || beside.to >= minDay : !maxDay || beside.from <= maxDay;
  };

  const empty = !resources.length;
  const invalid = schedule.invalid || sdCalendarInvalidItems(resources);
  const locked = disabled || readonly || busy || phase === 'error' || invalid || empty;
  const byId = useMemo(() => new Map(resources.map((resource) => [resource.id, resource])), [resources]);
  const { placed, unknown, unreadable } = useMemo(
    () => placeSchedulerEvents(items, state.moving, byId, clock),
    [items, state.moving, byId, clock],
  );
  const onScreen = useMemo(() => {
    const rows = new Map<string, SchedulerPlaced<T>[]>();
    for (const item of placed) {
      if (item.placement.lastDay < from || item.placement.firstDay > to) continue;
      const row = rows.get(item.event.resourceId);
      if (row) row.push(item);
      else rows.set(item.event.resourceId, [item]);
    }
    return rows;
  }, [placed, from, to]);

  const { cursor, ghost, proposal, resize, collapsed } = state;
  const sizes = state.sizes ?? schedulerSizes({ view, columns }, compact, width ?? 0);
  const { track } = sizes;
  const cells = !!renderCell && view !== 'day' && cellViews.includes(view);
  const dimBefore = dimPast ? now : null;
  const root = autoId && 'components-scheduler-' + autoId;
  const scene = useMemo<SchedulerScene<T, R>>(
    () => ({
      ...{
        t,
        clock,
        formats,
        transform,
        view,
        columns,
        resources,
        placed: onScreen,
        collapsed,
        today,
        dimBefore,
      },
      ...{ minDay, maxDay, working, holidays, track, compact, cells, id, autoId: root },
      movable: (event) => !!option.move && !locked && calendarAllows(option.move.movable, event),
      axis: option.move?.axis ?? 'both',
    }),
    // prettier-ignore
    [
      t, clock, formats, transform, view, columns, resources, onScreen, collapsed, today, dimBefore,
      minDay, maxDay, working, holidays, track, compact, cells, id, root, option, locked,
    ],
  );
  const rows = useMemo(() => schedulerRows(scene), [scene]);

  // A week without its weekend names the days that are drawn. Numbers are short enough for a phone.
  const span = view === 'week' && columns.length ? { from: columns[0]!, to: columns.at(-1)! } : range;
  const title =
    compact && byDay
      ? sdCalendarDateText(formats, from, true)
      : sdCalendarTitle(
          compact && view === 'week' ? 'range' : view,
          { anchor: date, from: span.from, to: span.to },
          formats,
          t,
        );

  const weekday = sdCalendarWeekday(columns[0] ?? date);
  const starts = resources.flatMap(
    (resource) => sdCalendarWorkingRanges(schedulerHoursOf(resource, working), weekday)?.[0]?.start ?? [],
  );
  const facts: SchedulerFacts<T, R> = {
    ...{
      option,
      clock,
      formats,
      t,
      transform,
      view,
      input,
      range,
      columns,
      title,
      minDay,
      maxDay,
      step,
      working,
    },
    ...{ locked, disabled, placed, canShift, resources, byId, rows, sizes, cells },
    columnsAt: (day) =>
      sdSchedulerColumns(sdSchedulerVisibleDays(view, day, firstDayOfWeek), view, hideWeekends),
    opensAt:
      sdCalendarTimeToMinutes(props.scrollTime ?? configuration?.scrollTime) ??
      (starts.length ? Math.min(...starts) : 480),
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
    onCellSelect: props.onCellSelect,
  };
  useLayoutEffect(() => session.connect(facts, host.current));
  const { length } = columns;
  useLayoutEffect(() => {
    if (measured) session.measure();
  }, [session, measured, width, compact, view, length]);
  useLayoutEffect(() => {
    if (measured) session.reveal();
  }, [session, measured, range]);
  useEffect(() => {
    if (measured) session.show(option, resources, range);
  }, [session, option, resources, range, measured]);
  const nowShown = byDay && date === today;
  useMinute(session, nowShown);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => (body.current ? allowTouchDrag(body.current) : undefined), [invalid]);

  useEffect(() => {
    // The rows are of other resources now, and these events go with the old ones.
    if (session.loader.state.value.items !== items) return;
    for (const event of unknown)
      session.warn(`The event "${event}" has a resourceId that is not in resources. It is not shown.`);
    for (const event of unreadable)
      session.warn(
        `The event "${event}" has a date that cannot be read, or no end after its start. It is not shown.`,
      );
  }, [session, items, unknown, unreadable]);
  useEffect(() => {
    for (const { id: resource, workingHours } of resources)
      for (const broken of sdCalendarBrokenWeekdays(workingHours))
        session.warn(
          `The working hours of "${resource}" on weekday ${broken} have a range that does not end after its start.`,
        );
  }, [session, resources]);
  useImperativeHandle(
    ref,
    () => ({
      reload: () => session.reload(),
      move: (event, target, source = 'api') => session.move(event, target, source),
    }),
    [session],
  );

  const label = ariaName(props) || t('core.component.scheduler.label');
  const gridHelp = id + '-grid';
  const eventHelp = id + '-event';
  const cursorRow = cursor && rows.find(({ key }) => key === cursor.rowKey);
  const at = () => {
    if (!cursorRow) return undefined;
    if (cursorRow.kind === 'group') return cursorRow.headerId;
    return cursorRow.cells ? cursorRow.cells.find(({ day }) => day === cursor.day)?.id : cursorRow.trackId;
  };
  const failed = state.failure?.id ?? null;
  const grays = schedule.skeleton
    ? rows.filter(({ kind }) => kind === 'resource').slice(0, SCHEDULER_SKELETON_ROWS)
    : [];

  const hour = (minutes: number) => (
    <div key={minutes} className="sd-scheduler__hour" role="columnheader">
      {sdCalendarClockText(minutes)}
    </div>
  );
  const axisDay = (name: string) => {
    const { today: isToday, holiday, weekday: short, openLabel, number } = schedulerDay(scene, name);
    return (
      <div
        key={name}
        className="sd-scheduler__axis-day"
        role="columnheader"
        data-axis-day=""
        data-date={name}
        data-today={isToday || undefined}
        data-holiday={holiday?.type}
        title={holiday?.label}
      >
        <span className="sd-scheduler__weekday">{short}</span>{' '}
        <button
          type="button"
          className="sd-scheduler__day-number"
          tabIndex={-1}
          onClick={() => session.goTo(name, 'day')}
        >
          <CalendarName>{openLabel}</CalendarName>
          <span aria-hidden="true">{number}</span>
        </button>
        {view === 'month' && holiday?.type === 'observance' && (
          <span className="sd-scheduler__holiday-dot" aria-hidden="true" />
        )}
      </div>
    );
  };
  const resourceRows = () =>
    rows.map((row) => {
      const own = cursor?.rowKey === row.key ? cursor : null;
      if (row.kind === 'group')
        return <SchedulerGroup key={row.key} session={session} row={row} cursor={own} />;
      const { id: resource } = row.resource;
      const mine = (event: string | null | undefined) =>
        event && row.blocks.some(({ key }) => key === event) ? event : null;
      return (
        <SchedulerResource
          key={row.key}
          scene={scene}
          session={session}
          row={row}
          skeleton={grays.indexOf(row)}
          cursor={own}
          ghost={ghost?.resourceId === resource ? ghost : null}
          proposal={
            proposal && !proposal.nowhere && proposal.target.resourceId === resource ? proposal : null
          }
          resize={mine(resize?.id) ? resize : null}
          dragging={mine(proposal?.id)}
          selected={mine(selected)}
          failed={mine(failed)}
          disabled={disabled}
          canCreate={!!option.create && !locked}
          step={step}
          eventHelp={eventHelp}
          renderEvent={props.renderEvent}
          renderResource={props.renderResource}
          renderCell={renderCell}
        />
      );
    });

  return (
    <section
      ref={host}
      className="sd-calendar-frame sd-scheduler"
      aria-label={label}
      data-autoid={root}
      data-compact={compact || undefined}
      data-view={view}
      data-from={from}
      data-to={to}
    >
      <CalendarToolbar
        session={session}
        title={title}
        views={views}
        view={view}
        canShift={canShift}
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
      <span className="sd-calendar__hidden" id={gridHelp}>
        {t('core.component.scheduler.grid-help')}
      </span>
      <span className="sd-calendar__hidden" id={eventHelp}>
        {t('core.component.scheduler.event-help')}
      </span>
      {invalid ? (
        <div className="sd-calendar__invalid">
          <SdDataState state="error" compact title={t('core.component.calendar.invalid-data')} />
        </div>
      ) : (
        <div
          className="sd-scheduler__scroller"
          data-region="scroller"
          style={calendarStyle({ '--sd-scheduler-columns': columns.length })}
        >
          <div
            className="sd-scheduler__grid"
            data-region="grid"
            role="grid"
            tabIndex={0}
            aria-label={`${label}, ${title}`}
            aria-describedby={gridHelp}
            aria-activedescendant={at()}
            aria-busy={busy || undefined}
            aria-disabled={disabled || undefined}
            onFocus={(event) => {
              if (event.target === event.currentTarget) session.focusGrid();
            }}
            onKeyDown={(event) => {
              if (event.target === event.currentTarget) session.gridKey(event);
            }}
          >
            <div className="sd-scheduler__head" data-region="head" role="rowgroup">
              <div className="sd-scheduler__head-row" role="row">
                <div className="sd-scheduler__corner" data-region="corner" role="columnheader">
                  <span className="sd-scheduler__corner-label">
                    {props.resourceLabel || t('core.component.scheduler.resources')}
                  </span>{' '}
                  <span className="sd-scheduler__count">· {resources.length}</span>
                </div>
                <div className="sd-scheduler__axis" data-region="axis" role="presentation">
                  {byDay ? HOURS.map(hour) : columns.map(axisDay)}
                </div>
              </div>
            </div>
            <div ref={body} className="sd-scheduler__body" role="rowgroup">
              {empty ? (
                <div className="sd-scheduler__empty-row" role="row">
                  <div className="sd-scheduler__empty" role="gridcell">
                    {props.renderEmpty?.(range) ?? (
                      <>
                        <GlyphCalendar />
                        <span className="sd-scheduler__empty-text">
                          {t('core.component.scheduler.empty')}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                resourceRows()
              )}
              {nowShown && !empty && (
                <div
                  className="sd-scheduler__now"
                  aria-hidden="true"
                  style={{
                    insetInlineStart: `calc(var(--sd-scheduler-resource) + ${schedulerHours(schedule.minutes)} - 1px)`,
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
