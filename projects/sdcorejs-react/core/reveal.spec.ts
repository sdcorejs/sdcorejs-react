import { expect, it } from 'vitest';
import { revealInline } from './reveal.js';

function box(left: number, right: number) {
  const element = document.createElement('div');
  element.getBoundingClientRect = () => ({ left, right }) as DOMRect;
  return element;
}

it.each([
  ['inside', 20, 80, 0],
  ['past the end', 90, 130, 30],
  ['before the start', -40, 10, -40],
  ['wider than the list', 30, 300, 30],
])('moves the list for an item %s', (_, left, right, expected) => {
  const list = box(0, 100);
  revealInline(list, box(left, right));
  expect(list.scrollLeft).toBe(expected);
});

it('keeps room next to the item', () => {
  const list = box(0, 100);
  revealInline(list, box(60, 90), 20);
  expect(list.scrollLeft).toBe(10);
  revealInline(list, box(15, 45), 20);
  expect(list.scrollLeft).toBe(5);
});

it('ignores a missing list or item', () => {
  expect(() => revealInline(null, box(0, 1))).not.toThrow();
  expect(() => revealInline(box(0, 1), undefined)).not.toThrow();
});
