import { describe, expect, it } from 'vitest';
import { sdCalendarFormats } from '../../calendar/src/calendar-format.js';
import {
  dispatchEnd,
  dispatchFilter,
  dispatchLoad,
  dispatchNumber,
  dispatchTime,
} from './dispatch-board.utils.js';

describe('the load of a resource', () => {
  it('is near from 90 percent on, and over above 100', () => {
    const level = (used: number, max = 100) => dispatchLoad({ used, max })?.level;
    expect([0, 89, 90, 100, 101].map((used) => level(used))).toEqual([
      ...['idle', 'normal', 'near', 'near', 'over'],
    ]);
    // Neither of these is exact in a computer.
    expect(level(0.63, 0.7)).toBe('near');
    expect(level(2.51, 2.5)).toBe('over');
    expect(level(-1, 2)).toBe('idle');
  });

  it('is nothing without a use of it', () => {
    expect(dispatchLoad(null)).toBeNull();
    expect(dispatchLoad({ used: 1, max: 0 })).toBeNull();
    expect(dispatchLoad({ used: Number.NaN, max: 2 })).toBeNull();
    expect(dispatchLoad({ used: 1, max: Number.POSITIVE_INFINITY })).toBeNull();
    expect(dispatchLoad({ used: 3, max: 2 })).toEqual({ used: 3, max: 2, unit: '', level: 'over', fill: 1 });
    expect(dispatchLoad({ used: 1, max: 4, unit: 't' })).toMatchObject({ unit: 't', fill: 0.25 });
  });

  it('is written as the language does', () => {
    expect(dispatchNumber(1.8, 'vi-VN')).toBe('1,8');
    expect(dispatchNumber(1 / 3, 'en-US')).toBe('0.33');
  });
});

describe('the place of a job', () => {
  const slot = { start: '2026/11/09 10:00:00', end: '2026/11/09 10:30:00', allDay: false };

  it('ends after the duration of the job', () => {
    expect(dispatchEnd(slot, 90)).toBe('2026/11/09 11:30:00');
    expect(dispatchEnd({ ...slot, start: '2026/11/09 23:30:00' }, 60)).toBe('2026/11/10 00:30:00');
    for (const duration of [undefined, 0, -5, Number.NaN]) expect(dispatchEnd(slot, duration)).toBe(slot.end);
    const days = { start: '2026/11/09', end: '2026/11/10', allDay: true };
    expect(dispatchEnd(days, 90)).toBe('2026/11/10');
    expect(dispatchEnd({ start: 'later', end: 'x', allDay: false }, 90)).toBe('x');
  });

  it('names the days when the hours do not say it', () => {
    const vi = sdCalendarFormats('vi-VN', 'vi');
    const en = sdCalendarFormats('en-US', 'en');
    const night = { start: '2026/11/09 22:00:00', end: '2026/11/10 01:00:00', allDay: false };
    expect(dispatchTime(vi, slot)).toBe('10:00–10:30');
    expect(dispatchTime(vi, night)).toBe('09/11 22:00–10/11 01:00');
    expect(dispatchTime(en, night)).toBe('Nov 9 22:00–Nov 10 01:00');
    expect(dispatchTime(vi, { start: '2026/11/09', end: '2026/11/09', allDay: true })).toBe('09/11');
    expect(dispatchTime(en, { start: '2026/11/09', end: '2026/11/10', allDay: true })).toBe('Nov 9–Nov 10');
    expect(dispatchTime(en, { start: 'a', end: 'b', allDay: false })).toBe('a–b');
  });
});

it('finds jobs by their title and their description', () => {
  const jobs = [
    { id: '1', title: 'Đơn Kho Bắc', description: 'Gấp' },
    { id: '2', title: 'Đơn 2', description: 'kho bắc · 2 tấn' },
    { id: '3', title: 'Đơn 3' },
  ];
  expect(dispatchFilter(jobs, ' KHO BẮC ', 'vi-VN').map(({ id }) => id)).toEqual(['1', '2']);
  expect(dispatchFilter(jobs, 'gấp').map(({ id }) => id)).toEqual(['1']);
  expect(dispatchFilter(jobs, '   ')).toBe(jobs);
});
