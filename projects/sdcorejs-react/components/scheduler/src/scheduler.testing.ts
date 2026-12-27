import { act } from '@testing-library/react';
import { vi } from 'vitest';
import type { Point } from '../../../core/pointer.js';
import type { SdSchedulerEvent, SdSchedulerResource } from './scheduler.model.js';

export interface Booking {
  readonly people: number;
}
export interface Room {
  readonly seats: number;
}

export const rooms = (): SdSchedulerResource<Room>[] => [
  { id: 'hall', title: 'Hall', description: '120 seats', icon: 'groups', data: { seats: 120 } },
  { id: 'lotus', title: 'Lotus', description: '8 seats', icon: 'door', group: 'Floor 3', data: { seats: 8 } },
  { id: 'iris', title: 'Iris', group: 'Floor 3', data: { seats: 6 } },
  { id: 'maple', title: 'Maple', group: 'Floor 5', data: { seats: 4 } },
  { id: 'cedar', title: 'Cedar', group: 'Floor 5', data: { seats: 10 } },
];

/** Monday 2026/11/09 and the day after. */
export const bookings = (): SdSchedulerEvent<Booking>[] => [
  {
    ...{ id: 'standup', title: 'Stand-up', resourceId: 'lotus', data: { people: 6 } },
    ...{ start: '2026/11/09 08:00:00', end: '2026/11/09 08:30:00' },
  },
  {
    ...{ id: 'review', title: 'Budget review', resourceId: 'lotus', color: 'warning', data: { people: 6 } },
    ...{ start: '2026/11/09 09:00:00', end: '2026/11/09 10:30:00' },
  },
  {
    ...{ id: 'overlap', title: 'Interview', resourceId: 'lotus', data: { people: 2 } },
    ...{ start: '2026/11/09 10:00:00', end: '2026/11/09 11:00:00' },
  },
  {
    ...{ id: 'client', title: 'Client visit', resourceId: 'iris', color: 'success', data: { people: 4 } },
    ...{ start: '2026/11/09 10:00:00', end: '2026/11/09 11:30:00' },
  },
  {
    ...{ id: 'training', title: 'Training', resourceId: 'cedar', data: { people: 9 } },
    ...{ start: '2026/11/09 13:00:00', end: '2026/11/09 17:00:00' },
  },
  {
    ...{ id: 'workshop', title: 'Workshop', resourceId: 'hall', allDay: true, data: { people: 80 } },
    ...{ start: '2026/11/09', end: '2026/11/10' },
  },
  {
    ...{ id: 'tuesday', title: 'Tuesday call', resourceId: 'maple', data: { people: 3 } },
    ...{ start: '2026/11/10 09:00:00', end: '2026/11/10 10:00:00' },
  },
];

/** 10:15 on Monday 2026/11/09 in Ho Chi Minh City. */
export const NOW = Date.UTC(2026, 10, 9, 3, 15);

const HOUR = 80;
const COLUMN = 120;
const HEAD = 41;
const GROUP = 32;

/** jsdom has no layout: 80px an hour, 120px a day, and rows as high as they say. `resize` changes the width. */
export function fakeLayout(width = 1122) {
  const observers = new Set<() => void>();
  let current = width;
  const rect = (left: number, top: number, wide: number, high: number) =>
    ({
      ...{ x: left, y: top, left, top, width: wide, height: high },
      ...{ right: left + wide, bottom: top + high },
    }) as DOMRect;
  const side = () => (current < 600 ? 120 : 240);
  const measure = (element: Element): DOMRect => {
    const { region, row, track, axisDay } = (element as HTMLElement).dataset ?? {};
    if (element.matches('.sd-scheduler, .sd-dispatch-board') || region === 'scroller')
      return rect(0, 0, current, 640);
    const scroller = document.querySelector<HTMLElement>('[data-region="scroller"]');
    if (!scroller) return rect(0, 0, 0, 0);
    const days = scroller.querySelectorAll('[data-axis-day]').length;
    const wide = days ? days * COLUMN : 24 * (current < 600 ? 64 : HOUR);
    const start = side() - scroller.scrollLeft;
    if (region === 'head') return rect(0, 0, side() + wide, HEAD);
    if (region === 'corner') return rect(0, 0, side(), HEAD);
    if (region === 'axis') return rect(start, 0, wide, HEAD);
    if (axisDay !== undefined) {
      const index = [...scroller.querySelectorAll('[data-axis-day]')].indexOf(element);
      return rect(start + index * COLUMN, 0, COLUMN, HEAD);
    }
    if (row !== undefined) {
      let top = HEAD - scroller.scrollTop;
      for (const other of scroller.querySelectorAll<HTMLElement>('[data-row]')) {
        const high = other.dataset.group ? GROUP : parseFloat(other.style.height);
        if (other === element) return rect(0, top, side() + wide, high);
        top += high;
      }
    }
    if (track !== undefined) {
      const { top, height } = measure(element.closest('[data-row]')!);
      return rect(start, top, wide, height);
    }
    return rect(0, 0, 0, 0);
  };
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return measure(this);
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

export const row = (resourceId: string) =>
  document.querySelector<HTMLElement>(`[role="row"][data-resource-id="${resourceId}"]`)!;
export const track = (resourceId: string) => row(resourceId).querySelector<HTMLElement>('[data-track]')!;

/** The place of an hour, or of the middle of a column, on the row of a resource. */
export function spot(resourceId: string, part: number): Point {
  const box = track(resourceId).getBoundingClientRect();
  const day = document.querySelector('.sd-scheduler')!.getAttribute('data-view') === 'day';
  const unit = day ? box.width / 24 : COLUMN;
  return { x: box.left + (day ? part : part + 0.5) * unit, y: box.top + box.height / 2 };
}
