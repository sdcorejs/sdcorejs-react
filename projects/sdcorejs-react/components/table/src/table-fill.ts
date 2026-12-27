// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table: SD_TABLE_LAYOUT and the fill mode), MIT.
import { createContext, useContext, useLayoutEffect, useSyncExternalStore, type RefObject } from 'react';
import type { SdValueObserver } from '../../../services/subscription.js';

/** What a page frame, such as SdPageList, asks of the tables inside it. */
export interface SdTableLayout {
  /** The element that takes the remaining height: a table, or a wrapper around one. Other tables keep their height. */
  readonly fillTarget: SdValueObserver<Element | null>;
}
export const SD_TABLE_LAYOUT = createContext<SdTableLayout | null>(null);

const never = () => () => {};
/** Smallest number of rows that stay in view. With less room the page scrolls instead of the table. */
const ROWS = 5;
/** Height of a row with one line of text. */
const ROW = 39;

/** Whether the table takes the remaining height of its frame. */
export function useTableFill(host: RefObject<HTMLElement | null>, cards: boolean): boolean {
  const target = useContext(SD_TABLE_LAYOUT)?.fillTarget;
  const inside = useSyncExternalStore(
    target ? (listener) => target.subscribe(listener) : never,
    () => !!host.current && !!target?.value?.contains(host.current),
    () => false,
  );
  // Cards are part of the page and scroll with it.
  const fill = inside && !cards;
  // The lines above and below the rows depend on the options, and the header on the filters in it. Measure them again
  // when something in the table changes. A minimum height of the content would be the height of every row.
  useLayoutEffect(() => {
    const table = host.current;
    if (!fill || !table) return;
    const measure = () => {
      const area = table.querySelector<HTMLElement>(':scope > .sd-table__scroll');
      const head = area?.querySelector<HTMLElement>('.ant-table-thead')?.offsetHeight ?? 0;
      // With little room the last lines are outside the table, so its own height does not tell theirs.
      const parts = [...table.children] as HTMLElement[];
      const top = Math.min(...parts.map((part) => part.offsetTop));
      const bottom = Math.max(...parts.map((part) => part.offsetTop + part.offsetHeight));
      const border = table.offsetHeight - table.clientHeight;
      const rest = area ? bottom - top - area.offsetHeight + border : 0;
      table.style.setProperty('--sd-table-fill-rows', head + ROWS * ROW + 'px');
      table.style.setProperty('--sd-table-fill-min', rest + head + ROWS * ROW + 'px');
    };
    const observer = new MutationObserver(measure);
    observer.observe(table, { childList: true, subtree: true });
    const size = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    size?.observe(table);
    measure();
    return () => {
      observer.disconnect();
      size?.disconnect();
      table.style.removeProperty('--sd-table-fill-rows');
      table.style.removeProperty('--sd-table-fill-min');
    };
  }, [host, fill]);
  return fill;
}
