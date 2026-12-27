import { useLayoutEffect, useState, type RefObject } from 'react';

/** The width of an element, `null` when it has none, `undefined` until it was measured. */
export function useWidth(host: RefObject<HTMLElement | null>): number | null | undefined {
  const [width, setWidth] = useState<number | null>();
  useLayoutEffect(() => {
    const element = host.current!;
    const measure = () => setWidth(element.getBoundingClientRect().width || null);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [host]);
  return width;
}
