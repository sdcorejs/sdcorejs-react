// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/directives column resize), MIT.
import {
  Children,
  createContext,
  useContext,
  useEffect,
  useRef,
  type ComponentProps,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { clampWidth } from './table-layout.js';

const InHeader = createContext(false);
/** A header cell of the table. Ant Design also draws a hidden copy of every title to measure the columns. */
export function HeaderCell(props: ComponentProps<'th'>) {
  // A column without a title has no header for a screen reader to announce.
  const Cell = Children.toArray(props.children).every((child) => child === '') ? 'td' : 'th';
  return (
    <InHeader.Provider value>
      <Cell {...props} />
    </InHeader.Provider>
  );
}
/** Keeps controls out of the hidden copy, where they would repeat ids and values. */
export function HeaderOnly({ children }: { children: ReactNode }) {
  return useContext(InHeader) ? children : null;
}

/** The CSS variable with the width of a column, set on the table. A drag only has to change the variable. */
export const widthVariable = (index: number) => '--sd-table-column-' + index;

/**
 * The edge of a header cell. Dragging it changes the width of the column, Escape puts it back. Keyboard users type the
 * width in the table setup.
 */
export function ResizeHandle({
  variable,
  min,
  max,
  onResize,
}: {
  variable: string;
  min?: string;
  max?: string;
  onResize: (width: string) => void;
}) {
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);
  function start(event: PointerEvent<HTMLSpanElement>) {
    const handle = event.currentTarget;
    const cell = handle.closest('th');
    const root = handle.closest<HTMLElement>('.sd-table');
    if (event.button !== 0 || !cell || !root || stop.current) return;
    event.preventDefault();
    event.stopPropagation();
    const { pointerId, clientX } = event;
    const from = cell.getBoundingClientRect().width;
    const before = root.style.getPropertyValue(variable);
    const direction = getComputedStyle(cell).direction === 'rtl' ? -1 : 1;
    let width: string | undefined;
    const move = (next: globalThis.PointerEvent) => {
      if (next.pointerId !== pointerId) return;
      const wanted = Math.max(0, from + (next.clientX - clientX) * direction);
      width = next.clientX === clientX ? undefined : clampWidth(wanted + 'px', min ?? '40px', max);
      root.style.setProperty(variable, width ?? (before || null));
    };
    const end = (keep: boolean) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('keydown', key, true);
      delete handle.dataset.active;
      delete root.dataset.resizing;
      stop.current = undefined;
      if (keep && width && width !== before) onResize(width);
      else root.style.setProperty(variable, before || null);
    };
    const up = (next: globalThis.PointerEvent) => {
      if (next.pointerId === pointerId) end(next.type === 'pointerup');
    };
    const key = (next: KeyboardEvent) => {
      if (next.key !== 'Escape') return;
      next.preventDefault();
      next.stopPropagation();
      end(false);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('keydown', key, true);
    handle.dataset.active = 'true';
    root.dataset.resizing = 'true';
    stop.current = () => end(false);
  }
  return <span className="sd-table__resize" aria-hidden="true" onPointerDown={start} />;
}
