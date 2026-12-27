import { expect, it, vi } from 'vitest';
import { placeMentions } from './mention-place.js';

it('stands below the name, above it without room, and never outside of the window', () => {
  const page = document.documentElement;
  vi.spyOn(page, 'clientWidth', 'get').mockReturnValue(400);
  vi.spyOn(page, 'clientHeight', 'get').mockReturnValue(600);
  const list = document.createElement('div');
  vi.spyOn(list, 'offsetWidth', 'get').mockReturnValue(200);
  vi.spyOn(list, 'offsetHeight', 'get').mockReturnValue(150);
  const at = (left: number, top: number) => {
    placeMentions(list, new DOMRect(left, top, 10, 20));
    return [list.style.left, list.style.top];
  };
  expect(at(50, 100)).toEqual(['50px', '124px']);
  expect(at(50, 500)).toEqual(['50px', '346px']);
  expect(at(390, 100)).toEqual(['188px', '124px']);
  expect(at(0, 100)).toEqual(['12px', '124px']);
});
