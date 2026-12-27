// Only tests import this file.
import { vi } from 'vitest';
import type { Point } from '../../../core/pointer.js';
import type { SdKanbanCard, SdKanbanColumn } from './kanban.model.js';

export interface Deal {
  readonly amount: number;
}
export type DealCard = SdKanbanCard<Deal>;

export const stages = (): SdKanbanColumn[] => [
  { id: 'new', label: 'New', color: 'info' },
  { id: 'talk/1', label: 'Talking', color: 'warning', prefixIcon: 'forum' },
  { id: 'won', label: 'Won', color: 'success', summary: '12,000' },
  { id: 'old', label: 'Archive', disabled: true },
];

export const deals = (): DealCard[] => [
  { id: 'd1', columnId: 'new', title: 'Lotus Hotel', searchText: 'Lotus Hotel Lan', data: { amount: 10 } },
  { id: 'd2', columnId: 'talk/1', title: 'Orchid Bank', data: { amount: 20 } },
  { id: 'd3', columnId: 'new', title: 'Daisy School', data: { amount: 30 } },
  { id: 'd4', columnId: 'new', title: 'Rose Clinic', data: { amount: 40 } },
  { id: 'd5', columnId: 'old', title: 'Old deal', data: { amount: 50 } },
];

const LANE = 300;
const HEAD = 48;
const CARD = 80;
const STEP = 88;

/** Over a column. `row` counts the cards from the top, and .1 is near the upper edge of one. */
export const over = (column: number, row: number): Point => ({
  x: column * LANE + LANE / 2,
  y: HEAD + Math.floor(row) * STEP + (row % 1) * CARD,
});

/** jsdom has no layout: columns are 300px wide, and cards 80px high with 8px between them. */
export function fakeLayout(width = 1200) {
  const rect = (left: number, top: number, wide: number, high: number) =>
    ({
      ...{ x: left, y: top, left, top, width: wide, height: high },
      ...{ right: left + wide, bottom: top + high },
    }) as DOMRect;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.matches('.sd-kanban, .sd-kanban__board')) return rect(0, 0, width, 640);
    const lane = this.closest('[data-column-id]');
    const column = [...document.querySelectorAll('[data-column-id]')].indexOf(lane!);
    if (!lane || column < 0) return rect(0, 0, 0, 0);
    if (this === lane) return rect(column * LANE, 0, LANE, 640);
    const row = [...lane.querySelectorAll('[data-card-id]')].indexOf(this);
    return row < 0 ? rect(0, 0, 0, 0) : rect(column * LANE + 8, HEAD + row * STEP, LANE - 16, CARD);
  });
}
