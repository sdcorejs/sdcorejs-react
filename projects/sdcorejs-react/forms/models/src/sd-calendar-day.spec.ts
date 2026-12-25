import { describe, it, expect, vi } from 'vitest';
import { sdNormalizeCalendarDay } from './sd-calendar-day.js';

// Shared calendar-day reading of <sd-date> and <sd-chip-calendar> (chip-calendar handoff 4.7).
describe('sdNormalizeCalendarDay', () => {
  it('reads canonical days, Dates, timestamps, ISO and RFC-1123 strings without a zone', () => {
    expect(sdNormalizeCalendarDay('2026/10/05')).toBe('2026/10/05');
    expect(sdNormalizeCalendarDay(new Date(2026, 9, 5, 23, 30))).toBe('2026/10/05');
    expect(sdNormalizeCalendarDay(new Date(2026, 9, 5).getTime())).toBe('2026/10/05');
    expect(sdNormalizeCalendarDay(new Date(2026, 9, 5, 12).toISOString())).toBe('2026/10/05');
    expect(sdNormalizeCalendarDay(new Date(2026, 9, 5, 12).toUTCString())).toBe('2026/10/05');
  });

  it('returns null for empty and unreadable values', () => {
    for (const value of [null, undefined, '', 'not a date', {}]) {
      expect(sdNormalizeCalendarDay(value)).toBeNull();
    }
  });

  it('asks the zone for the day of an instant when a zone is configured', () => {
    const zone = { timeZone: 'America/New_York', toFormat: vi.fn().mockReturnValue('2026/10/04') };
    expect(sdNormalizeCalendarDay('2026-10-05T02:00:00.000Z', zone)).toBe('2026/10/04');
    expect(zone.toFormat).toHaveBeenCalledWith('2026-10-05T02:00:00.000Z', 'yyyy/MM/dd');
  });

  it('ignores a local zone', () => {
    const zone = { timeZone: 'local', toFormat: vi.fn() };
    expect(sdNormalizeCalendarDay('2026/10/05', zone)).toBe('2026/10/05');
    expect(zone.toFormat).not.toHaveBeenCalled();
  });
});
