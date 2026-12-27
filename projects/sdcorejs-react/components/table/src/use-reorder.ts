// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/components/config/config.component.ts), MIT.
// Angular drags with the CDK. This is a small list with rows of one height, so pointer events are enough.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { useSdI18n } from '../../../core/index.js';

interface Held {
  key: string;
  by: 'pointer' | 'keyboard';
  /** The order to go back to. */
  before: readonly string[];
}
/** Pixels the mouse moves before a press on a tile becomes a drag. */
const slack = 6;
/** Distance from the edge of the scroll area where a drag scrolls it. */
const edge = 28;
/** The nearest area around the list that has something to scroll, or the page. */
function scrollArea(list: HTMLElement, line: boolean): Element {
  if (line) return list;
  for (let area: HTMLElement | null = list; area; area = area.parentElement)
    if (area.scrollHeight > area.clientHeight && /auto|scroll/.test(getComputedStyle(area).overflowY))
      return area;
  return document.scrollingElement ?? document.documentElement;
}

/**
 * Reorder the rows of a list, or the tiles of a grid, with the pointer or the keyboard. They move while the handle is
 * held. Escape puts them back. Every one has `data-reorder` with its key.
 */
export function useReorder({
  list,
  keys,
  label,
  order,
  onDrop,
  onCancel,
  grid,
  line = false,
}: {
  list: RefObject<HTMLElement | null>;
  /** The rows in their order. A function gives the rows that the held one can move between. */
  keys: readonly string[] | ((key: string) => readonly string[]);
  label: (key: string) => string;
  /** Show the rows in this order. */
  order: (keys: readonly string[]) => void;
  /** The row was put down. `before` is the order at the start, `after` the one at the end. */
  onDrop?: (key: string, before: readonly string[], after: readonly string[]) => void;
  /** The rows are back at the start. */
  onCancel?: () => void;
  /** Tiles that wrap: they follow each other from left to right, then down. */
  grid?: boolean;
  /** Tiles in one line. The list itself scrolls sideways, and the height of the pointer does not matter. */
  line?: boolean;
}) {
  const { t } = useSdI18n();
  const [held, setHeld] = useState<Held>();
  const [message, setMessage] = useState('');
  const keysOf = (key: string) => (typeof keys === 'function' ? keys(key) : keys);
  /** Moves can follow each other before the next render, so `moved` holds the order meanwhile. */
  const latest = useRef({ keysOf, order, moved: undefined as readonly string[] | undefined });
  useEffect(() => {
    latest.current = { keysOf, order, moved: undefined };
  });
  const orderOf = (key: string) => latest.current.moved ?? latest.current.keysOf(key);
  const say = (kind: 'picked' | 'moved' | 'dropped', key: string, index: number) =>
    setMessage(
      t(`core.component.table.config.reorder-${kind}`, {
        title: label(key),
        index: index + 1,
        total: keysOf(key).length,
      }),
    );
  function move(key: string, to: number) {
    const current = orderOf(key);
    const from = current.indexOf(key);
    if (from < 0 || to < 0 || to >= current.length || from === to) return false;
    const next = current.filter((item) => item !== key);
    next.splice(to, 0, key);
    latest.current.moved = next;
    latest.current.order(next);
    return true;
  }
  function drop() {
    if (!held) return;
    const after = orderOf(held.key);
    say('dropped', held.key, after.indexOf(held.key));
    setHeld(undefined);
    onDrop?.(held.key, held.before, after);
  }
  function cancel() {
    if (!held) return;
    latest.current.order(held.before);
    setMessage(t('core.component.table.config.reorder-cancelled'));
    setHeld(undefined);
    onCancel?.();
  }
  const end = useRef({ drop, cancel, move });
  useEffect(() => {
    end.current = { drop, cancel, move };
  });

  const dragged = held?.by === 'pointer' ? held.key : undefined;
  const x = useRef(0);
  const y = useRef(0);
  const pointer = useRef(0);
  /** The press on a handle. The tile around it hears it too. */
  const onHandle = useRef<Event>(undefined);
  function hold(key: string, event: { clientX: number; clientY: number; pointerId: number }) {
    x.current = event.clientX;
    y.current = event.clientY;
    pointer.current = event.pointerId;
    setHeld({ key, by: 'pointer', before: keysOf(key) });
  }
  useEffect(() => {
    const root = list.current;
    if (!dragged || !root) return;
    let frame = 0;
    const area = scrollArea(root, line);
    /** The place of the pointer among the other rows. */
    const place = () => {
      let to = 0;
      const others = new Set(latest.current.keysOf(dragged));
      others.delete(dragged);
      for (const row of root.querySelectorAll<HTMLElement>('[data-reorder]')) {
        if (!others.has(row.dataset.reorder!)) continue;
        const { top, bottom, left, height, width } = row.getBoundingClientRect();
        const passed = line
          ? x.current > left + width / 2
          : grid
            ? y.current > bottom || (y.current >= top && x.current > left + width / 2)
            : y.current > top + height / 2;
        if (passed) to++;
      }
      end.current.move(dragged, to);
    };
    const scroll = () => {
      const box = area.getBoundingClientRect();
      if (line) {
        const by = x.current < box.left + edge ? -6 : x.current > box.right - edge ? 6 : 0;
        const before = area.scrollLeft;
        if (by) area.scrollLeft += by;
        if (area.scrollLeft !== before) place();
        frame = requestAnimationFrame(scroll);
        return;
      }
      const whole = area === document.scrollingElement;
      const top = whole ? 0 : Math.max(0, box.top);
      const bottom = whole ? window.innerHeight : Math.min(window.innerHeight, box.bottom);
      const by = y.current < top + edge ? -6 : y.current > bottom - edge ? 6 : 0;
      const before = area.scrollTop;
      if (by) area.scrollTop += by;
      if (area.scrollTop !== before) place();
      frame = requestAnimationFrame(scroll);
    };
    // The handle moves in the document with its row, which ends a pointer capture. The window hears every event.
    const follow = (event: globalThis.PointerEvent) => {
      if (event.pointerId !== pointer.current) return;
      x.current = event.clientX;
      y.current = event.clientY;
      place();
    };
    const stop = (event: globalThis.PointerEvent) => {
      if (event.pointerId !== pointer.current) return;
      if (event.type === 'pointerup') end.current.drop();
      else end.current.cancel();
    };
    const key = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      end.current.cancel();
    };
    window.addEventListener('pointermove', follow);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('keydown', key, true);
    frame = requestAnimationFrame(scroll);
    return () => {
      window.removeEventListener('pointermove', follow);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('keydown', key, true);
      cancelAnimationFrame(frame);
    };
  }, [dragged, list, grid, line]);

  return {
    held: held?.key,
    /** For a live region inside the dialog. */
    message,
    /** Lets the mouse drag the whole tile. A finger scrolls the page there and uses the handle. */
    surface: (key: string) => ({
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (event.button !== 0 || event.pointerType !== 'mouse' || onHandle.current === event.nativeEvent)
          return;
        const { clientX, clientY } = event;
        const follow = (moved: globalThis.PointerEvent) => {
          if (Math.hypot(moved.clientX - clientX, moved.clientY - clientY) < slack) return;
          end();
          hold(key, moved);
          // The release of the mouse is not a click on the tile.
          const block = (click: MouseEvent) => {
            click.preventDefault();
            click.stopPropagation();
          };
          window.addEventListener('click', block, true);
          window.addEventListener(
            'pointerup',
            () => setTimeout(() => window.removeEventListener('click', block, true)),
            { once: true },
          );
        };
        const end = () => {
          window.removeEventListener('pointermove', follow);
          window.removeEventListener('pointerup', end);
          window.removeEventListener('pointercancel', end);
        };
        window.addEventListener('pointermove', follow);
        window.addEventListener('pointerup', end);
        window.addEventListener('pointercancel', end);
      },
    }),
    handle: (key: string) => ({
      onPointerDown(event: PointerEvent<HTMLElement>) {
        onHandle.current = event.nativeEvent;
        if (event.button !== 0 || held) return;
        // Safari does not focus a button on press, and the keys belong to the handle.
        event.currentTarget.focus();
        hold(key, event);
      },
      onKeyDown(event: KeyboardEvent<HTMLElement>) {
        const mine = held?.key === key && held.by === 'keyboard';
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          if (mine) drop();
          else if (!held) {
            setHeld({ key, by: 'keyboard', before: keysOf(key) });
            say('picked', key, keysOf(key).indexOf(key));
          }
        } else if (mine && (grid ? /^Arrow/ : /^Arrow(Up|Down)$/).test(event.key)) {
          event.preventDefault();
          const to = orderOf(key).indexOf(key) + (/Up|Left/.test(event.key) ? -1 : 1);
          if (move(key, to)) say('moved', key, to);
        } else if (mine && event.key === 'Escape') {
          // Escape puts the row back. The dialog stays open.
          event.preventDefault();
          event.stopPropagation();
          cancel();
        }
      },
      onBlur() {
        if (held?.key === key && held.by === 'keyboard') drop();
      },
    }),
  };
}
