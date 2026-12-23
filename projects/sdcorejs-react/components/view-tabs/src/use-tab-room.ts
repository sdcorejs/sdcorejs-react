import { useLayoutEffect, useRef, useState } from 'react';

/** Below this width of the component the strip scrolls and the actions share one menu. */
const narrowWidth = 600;
/** Arrow and padding of the "More" button, added to its text. */
const moreChrome = 44;

export interface TabRoom {
  readonly narrow: boolean;
  /** Width for the tabs and the "More" button. */
  readonly available: number | null;
  readonly widths: ReadonlyMap<string, number> | null;
  readonly more: number;
}

const same = (a: TabRoom, b: TabRoom) =>
  a.narrow === b.narrow &&
  a.available === b.available &&
  a.more === b.more &&
  a.widths?.size === b.widths?.size &&
  [...(b.widths ?? [])].every(([id, width]) => a.widths?.get(id) === width);

/** Measures a hidden copy of all tabs, also of those that are not on the strip. `content` changes with the tabs. */
export function useTabRoom(content: string) {
  const host = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const [room, change] = useState<TabRoom>({ narrow: false, available: null, widths: null, more: 0 });
  useLayoutEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    // The first call comes before the page is painted.
    const observer = new ResizeObserver(() => {
      const width = host.current!.getBoundingClientRect().width;
      const widths = new Map<string, number>();
      let more = 0;
      for (const item of copy.current!.children) {
        const size = Math.ceil(item.getBoundingClientRect().width);
        const id = (item as HTMLElement).dataset['view'];
        if (id === undefined) more = size + moreChrome;
        else widths.set(id, size);
      }
      const next = {
        narrow: width > 0 && width < narrowWidth,
        available: area.current!.clientWidth,
        widths,
        more,
      };
      change((room) => (same(room, next) ? room : next));
    });
    for (const { current } of [host, area, copy]) observer.observe(current!);
    return () => observer.disconnect();
  }, [content]);
  return { host, area, copy, room };
}
