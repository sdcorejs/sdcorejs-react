// Adapted from SDCoreJS Angular v19 at 085d4788d (components/calendar/src/calendar.component), MIT.
import { use, useEffect, useMemo, type RefObject } from 'react';
import { useSdConfiguration, useSdI18n } from '../../../core/index.js';
import { useOwn } from '../../../core/use-own.js';
import { useWidth } from '../../../core/use-width.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { useObserved } from '../../../services/use-observed.js';
import { sdCalendarFormats } from './calendar-format.js';
import { SD_CALENDAR_CONFIGURATION } from './calendar.configuration.js';
import type { SdCalendarDateInput, SdCalendarHoliday, SdCalendarWorkingHours } from './calendar.model.js';
import {
  sdCalendarBoundDay,
  sdCalendarBrokenWeekdays,
  sdCalendarCarrierDay,
  sdCalendarHolidayMap,
  sdCalendarInvalidItems,
  sdCalendarNormalizeStep,
  sdCalendarReadDay,
  sdCalendarResolveFirstDayOfWeek,
  sdCalendarResolveStep,
  sdCalendarResolveWorkingHours,
} from './calendar.utils.js';
import type { ScheduleFacts, ScheduleSession, ScheduleState } from './schedule-session.js';

/** Below this width of the component itself, there is no room for everything. */
const COMPACT = 600;

/** The props that the calendar and the scheduler read in the same way. */
export interface ScheduleProps {
  date?: SdCalendarDateInput | null;
  onDateChange?: (day: string) => void;
  selectedId?: string | null;
  onSelectedIdChange?: (id: string | null) => void;
  step?: number;
  firstDayOfWeek?: number;
  workingHours?: SdCalendarWorkingHours | null;
  holidays?: readonly SdCalendarHoliday[];
  minDate?: SdCalendarDateInput | 'TODAY' | null;
  maxDate?: SdCalendarDateInput | 'TODAY' | null;
  disabled?: boolean;
  readonly?: boolean;
}

/** What the component shows, before anything of its layout. */
export function useSchedule<
  E extends { readonly id: string; readonly title: string },
  V,
  F extends ScheduleFacts<E, V>,
  S extends ScheduleState,
>(host: RefObject<HTMLElement | null>, session: ScheduleSession<E, V, F, S>, props: ScheduleProps) {
  const { onDateChange, onSelectedIdChange, disabled, readonly } = props;
  const { t, locale } = useSdI18n();
  const { language } = useSdConfiguration();
  const clock = useSdDateTime();
  const configuration = use(SD_CALENDAR_CONFIGURATION);
  const loaded = useObserved(session.loader.state);
  const state = useObserved(session.state);
  const announcement = useObserved(session.announcer.text);
  const width = useWidth(host);

  const { now } = state;
  const wall = useMemo(() => clock.toWallClock(new Date(now))!, [clock, now]);
  const today = sdCalendarCarrierDay(wall);
  const [wantedDate, keepDate] = useOwn<SdCalendarDateInput | null>(props.date, null);
  const date = (wantedDate === null ? null : sdCalendarReadDay(wantedDate, clock)) ?? today;
  const [selected, keepSelected] = useOwn<string | null>(props.selectedId, null);

  const working = sdCalendarResolveWorkingHours(props.workingHours, configuration);
  const holidays = useMemo(
    () => sdCalendarHolidayMap(props.holidays, configuration, clock),
    [props.holidays, configuration, clock],
  );
  const formats = useMemo(() => sdCalendarFormats(locale, language), [locale, language]);
  const { items, phase, everLoaded } = loaded;
  const invalid = useMemo(() => sdCalendarInvalidItems(items), [items]);

  useEffect(() => () => session.stop(), [session]);
  useEffect(() => session.checkSelected(selected), [session, selected, loaded]);
  useEffect(() => {
    if (disabled || readonly) session.abortMove();
  }, [session, disabled, readonly]);
  const badStep = props.step ?? configuration?.step;
  useEffect(() => {
    if (badStep !== undefined && sdCalendarNormalizeStep(badStep) === null)
      session.warn(`A step of ${badStep} is not 5, 10, 15, 20, 30 or 60. It is 30 now.`);
  }, [session, badStep]);
  useEffect(() => {
    for (const weekday of sdCalendarBrokenWeekdays(working))
      session.warn(`The working hours of weekday ${weekday} have a range that does not end after its start.`);
  }, [session, working]);

  return {
    t,
    clock,
    configuration,
    formats,
    width,
    /** The first render has no width, and loads nothing. */
    measured: width !== undefined,
    compact: !!width && width < COMPACT,
    state,
    announcement,
    items,
    phase,
    busy: phase === 'loading' || phase === 'reloading',
    /** The first load draws gray blocks. */
    skeleton: phase === 'loading' && !everLoaded,
    invalid,
    now,
    minutes: wall.getHours() * 60 + wall.getMinutes(),
    today,
    date,
    setDate: (day: string) => {
      if (day === wantedDate) return;
      keepDate(day);
      onDateChange?.(day);
    },
    selected,
    setSelected: (id: string | null) => {
      if (id === selected) return;
      keepSelected(id);
      onSelectedIdChange?.(id);
    },
    step: sdCalendarResolveStep(props.step, configuration),
    firstDayOfWeek: sdCalendarResolveFirstDayOfWeek(props.firstDayOfWeek, configuration),
    working,
    holidays,
    minDay: sdCalendarBoundDay(props.minDate, today, clock),
    maxDay: sdCalendarBoundDay(props.maxDate, today, clock),
  };
}

/** Reads the clock again every minute as long as the current time is on screen. */
export function useMinute(session: { tick(): void }, on: boolean): void {
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => session.tick(), 60_000);
    return () => clearInterval(timer);
  }, [session, on]);
}
