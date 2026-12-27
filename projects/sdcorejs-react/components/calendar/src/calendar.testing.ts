// Adapted from SDCoreJS Angular v19 at 085d4788d (components/calendar/src/calendar.testing, testing/schedule-testing),
// MIT. Only tests import this file.
import { act, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import type { Point } from '../../../core/pointer.js';
import { SdDateTimeService } from '../../../services/date-time/index.js';
import type { SdCalendarEvent } from './calendar.model.js';

export const clockFor = (timeZone: string) => new SdDateTimeService(timeZone);

export interface Room {
  readonly room: string;
}
/** The week from Monday 2026/10/19. */
export const weekEvents = (): SdCalendarEvent<Room>[] => [
  {
    id: 'standup',
    title: 'Team stand-up',
    start: '2026/10/19 09:00:00',
    end: '2026/10/19 09:30:00',
    data: { room: 'Lotus' },
  },
  {
    id: 'review',
    title: 'Budget review',
    start: '2026/10/21 14:00:00',
    end: '2026/10/21 15:30:00',
    color: 'warning',
    data: { room: 'Orchid' },
  },
  {
    id: 'client',
    title: 'Client visit',
    start: '2026/10/22 09:30:00',
    end: '2026/10/22 10:30:00',
    color: 'success',
    data: { room: 'Daisy' },
  },
  {
    id: 'one-on-one',
    title: 'One on one',
    start: '2026/10/22 10:00:00',
    end: '2026/10/22 10:30:00',
    data: { room: 'Online' },
  },
  {
    id: 'leave',
    title: 'Leave',
    start: '2026/10/22',
    end: '2026/10/23',
    allDay: true,
    color: 'secondary',
    data: { room: '' },
  },
  {
    id: 'deadline',
    title: 'Report deadline',
    start: '2026/10/23',
    allDay: true,
    color: 'error',
    data: { room: '' },
  },
  {
    id: 'night',
    title: 'Night shift',
    start: '2026/10/22 22:00:00',
    end: '2026/10/23 06:00:00',
    color: 'rebeccapurple',
    data: { room: 'Store' },
  },
  {
    id: 'old',
    title: 'Last week',
    start: '2026/10/12 09:00:00',
    end: '2026/10/12 10:00:00',
    data: { room: 'Lotus' },
  },
];

/** The same as an instant: 10:40 on Thursday 2026/10/22 in Ho Chi Minh City. */
export const NOW = Date.UTC(2026, 9, 22, 3, 40);

/** A promise that the test settles. */
export function deferred<V>() {
  let resolve!: (value: V) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<V>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

const HOUR = 48;
const COLUMN = 100;
/** The place of an hour in a column of the time grid that `fakeLayout` draws. */
export const at = (column: number, hour: number): Point => ({
  x: column * COLUMN + COLUMN / 2,
  y: hour * HOUR,
});

/** jsdom has no layout: every column is 100px wide and every hour 48px high. `resize` changes the calendar's width. */
export function fakeLayout(width = 960) {
  const observers = new Set<() => void>();
  let current = width;
  const rect = (left: number, top: number, wide: number, high: number) =>
    ({
      x: left,
      y: top,
      left,
      top,
      width: wide,
      height: high,
      right: left + wide,
      bottom: top + high,
    }) as DOMRect;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const { region } = (this as HTMLElement).dataset ?? {};
    const columns = [...document.querySelectorAll('[data-day-column]')];
    if (this.matches('.sd-calendar')) return rect(0, 0, current, 640);
    if (region === 'time-grid') return rect(0, 0, columns.length * COLUMN, 24 * HOUR);
    if (region === 'scroller') return rect(0, 0, columns.length * COLUMN, 24 * HOUR);
    const index = columns.indexOf(this);
    return index < 0 ? rect(0, 0, 0, 0) : rect(index * COLUMN, 0, COLUMN, 24 * HOUR);
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      readonly #call: () => void;
      constructor(call: () => void) {
        this.#call = call;
      }
      observe() {
        observers.add(this.#call);
      }
      disconnect() {
        observers.delete(this.#call);
      }
    },
  );
  return {
    resize(next: number) {
      current = next;
      act(() => observers.forEach((call) => call()));
    },
  };
}

type Kind = 'mouse' | 'touch';
const pointer = (type: 'Down' | 'Move' | 'Up', target: Element | Window, { x, y }: Point, kind: Kind) =>
  fireEvent[`pointer${type}`](target, {
    pointerId: 1,
    pointerType: kind,
    isPrimary: true,
    button: 0,
    clientX: x,
    clientY: y,
  });
export const press = (target: Element, from: Point, kind: Kind = 'mouse') =>
  pointer('Down', target, from, kind);
export const moveTo = (to: Point, kind: Kind = 'mouse') => pointer('Move', window, to, kind);
export const release = (to: Point, kind: Kind = 'mouse') => pointer('Up', window, to, kind);
/** Press, move and let go. */
export function drag(target: Element, from: Point, to: Point) {
  press(target, from);
  moveTo({ x: from.x, y: from.y + 3 });
  moveTo(to);
  release(to);
}
