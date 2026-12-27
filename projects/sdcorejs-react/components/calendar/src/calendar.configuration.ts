// Adapted from SDCoreJS Angular v19 at 085d4788d (components/calendar/src/calendar.configuration), MIT.
import { createContext } from 'react';
import type { SdCalendarHoliday, SdCalendarWorkingHours } from './calendar.model.js';

/** Defaults of the application for `SdCalendar` and `SdScheduler`. A prop wins over them. */
export interface ISdCalendarConfiguration {
  /** 0 to 6, where 0 is Sunday. @defaultValue 1 */
  firstDayOfWeek?: number;
  /** Minutes of one slot: 5, 10, 15, 20, 30 or 60. @defaultValue 30 */
  step?: number;
  /** `null` shades no hours. @defaultValue Monday to Friday, 08:00 to 12:00 and 13:00 to 17:30 */
  workingHours?: SdCalendarWorkingHours | null;
  holidays?: readonly SdCalendarHoliday[];
  /** `'HH:mm'` at the top when the week or day opens. @defaultValue the first working hour on screen */
  scrollTime?: string;
}

/** Give the defaults with `<SD_CALENDAR_CONFIGURATION value={…}>`. */
export const SD_CALENDAR_CONFIGURATION = createContext<ISdCalendarConfiguration | null>(null);

const WORKDAY = [
  { from: '08:00', to: '12:00' },
  { from: '13:00', to: '17:30' },
] as const;

export const SD_CALENDAR_DEFAULTS = {
  firstDayOfWeek: 1,
  step: 30,
  agendaDays: 14,
  scrollTime: '08:00',
  workingHours: { 1: WORKDAY, 2: WORKDAY, 3: WORKDAY, 4: WORKDAY, 5: WORKDAY } as SdCalendarWorkingHours,
} as const;
