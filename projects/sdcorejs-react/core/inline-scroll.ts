import { useLayoutEffect, useState, type RefObject } from 'react';

interface HiddenEnds {
  /** The list is wider than its frame. */
  overflowing: boolean;
  start: boolean;
  end: boolean;
}
const nothingHidden: HiddenEnds = { overflowing: false, start: false, end: false };

function read(node: HTMLElement, frame: HTMLElement): HiddenEnds {
  const { scrollWidth, clientWidth } = node;
  // Negative in a list that runs from right to left.
  const scrolled = Math.abs(node.scrollLeft);
  return {
    overflowing: scrollWidth > frame.clientWidth,
    start: scrolled > 0,
    end: scrolled + clientWidth < scrollWidth - 1,
  };
}
const same = (a: HiddenEnds, b: HiddenEnds) =>
  a.overflowing === b.overflowing && a.start === b.start && a.end === b.end;

/**
 * Which ends of a horizontally scrolling list hide something. The wheel moves the list, as a mouse has no other way.
 * `frame` is the element that `overflowing` is measured against. `reveal` runs when the list got another width.
 */
export function useInlineScroll(
  list: RefObject<HTMLElement | null>,
  {
    count,
    frame = list,
    reveal,
  }: { count: number; frame?: RefObject<HTMLElement | null>; reveal: () => void },
): HiddenEnds {
  const [hidden, setHidden] = useState(nothingHidden);
  useLayoutEffect(() => {
    const node = list.current;
    const around = frame.current;
    if (!node || !around) return;
    const measure = () =>
      setHidden((last) => {
        const next = read(node, around);
        return same(last, next) ? last : next;
      });
    // The widths are only known here, after the layout and before the paint.
    measure();
    let width = node.clientWidth;
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            measure();
            if (width !== node.clientWidth) reveal();
            width = node.clientWidth;
          });
    observer?.observe(node);
    // React listens to the wheel without the right to stop the page from scrolling.
    const roll = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || node.scrollWidth <= node.clientWidth) return;
      event.preventDefault();
      node.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    };
    node.addEventListener('scroll', measure, { passive: true });
    node.addEventListener('wheel', roll, { passive: false });
    return () => {
      observer?.disconnect();
      node.removeEventListener('scroll', measure);
      node.removeEventListener('wheel', roll);
    };
  }, [list, frame, count, reveal]);
  return hidden;
}
