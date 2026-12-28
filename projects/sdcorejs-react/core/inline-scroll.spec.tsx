import { fireEvent, render } from '@testing-library/react';
import { useCallback, useRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { useInlineScroll } from './inline-scroll.js';

afterEach(() => vi.restoreAllMocks());

function List({ count }: { count: number }) {
  const list = useRef<HTMLDivElement>(null);
  const hidden = useInlineScroll(list, { count, reveal: useCallback(() => undefined, []) });
  return <div ref={list} data-testid="list" data-hidden={JSON.stringify(hidden)} />;
}

it('says which ends hide something, also after the list grew', () => {
  let width = 300;
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(300);
  vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(() => width);
  const { getByTestId, rerender } = render(<List count={2} />);
  const list = getByTestId('list');
  const hidden = () => JSON.parse(list.dataset.hidden!) as unknown;
  expect(hidden()).toEqual({ overflowing: false, start: false, end: false });
  width = 900;
  rerender(<List count={6} />);
  expect(hidden()).toEqual({ overflowing: true, start: false, end: true });
  list.scrollLeft = 100;
  fireEvent.scroll(list);
  expect(hidden()).toEqual({ overflowing: true, start: true, end: true });
  list.scrollLeft = 600;
  fireEvent.scroll(list);
  expect(hidden()).toEqual({ overflowing: true, start: true, end: false });
  // From right to left a browser counts below zero.
  list.scrollLeft = -600;
  fireEvent.scroll(list);
  expect(hidden()).toEqual({ overflowing: true, start: true, end: false });
});

it('turns the wheel into a sideways move and stops the page only while there is something to see', () => {
  const { getByTestId } = render(<List count={2} />);
  const list = getByTestId('list');
  expect(fireEvent.wheel(list, { deltaY: 40 })).toBe(true);
  vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(900);
  expect(fireEvent.wheel(list, { deltaY: 40 })).toBe(false);
  expect(list.scrollLeft).toBe(40);
  // Three lines of a mouse that counts lines
  fireEvent.wheel(list, { deltaY: 3, deltaMode: 1 });
  expect(list.scrollLeft).toBe(88);
  expect(fireEvent.wheel(list, { deltaY: 1, deltaX: 40 })).toBe(true);
});
