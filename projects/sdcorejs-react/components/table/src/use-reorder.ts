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
/** Distance from the edge of the list where a drag scrolls it. */
const edge = 28;

/**
 * Reorder the rows of a list with the pointer or the keyboard. The rows move while the handle is held. Escape puts them
 * back. Every row has `data-reorder` with its key.
 */
export function useReorder({
  list,
  keys,
  label,
  order,
}: {
  list: RefObject<HTMLElement | null>;
  keys: readonly string[];
  label: (key: string) => string;
  /** Show the rows in this order. */
  order: (keys: readonly string[]) => void;
}) {
  const { t } = useSdI18n();
  const [held, setHeld] = useState<Held>();
  const [message, setMessage] = useState('');
  const latest = useRef({ keys, order });
  useEffect(() => {
    latest.current = { keys, order };
  });
  const say = (kind: 'picked' | 'moved' | 'dropped', key: string, index: number) =>
    setMessage(
      t(`core.component.table.config.reorder-${kind}`, {
        title: label(key),
        index: index + 1,
        total: keys.length,
      }),
    );
  function move(key: string, to: number) {
    const current = latest.current.keys;
    const from = current.indexOf(key);
    if (from < 0 || to < 0 || to >= current.length || from === to) return false;
    const next = current.filter((item) => item !== key);
    next.splice(to, 0, key);
    latest.current.keys = next;
    latest.current.order(next);
    return true;
  }
  function drop() {
    if (!held) return;
    say('dropped', held.key, latest.current.keys.indexOf(held.key));
    setHeld(undefined);
  }
  function cancel() {
    if (!held) return;
    latest.current.order(held.before);
    setMessage(t('core.component.table.config.reorder-cancelled'));
    setHeld(undefined);
  }
  const end = useRef({ drop, cancel, move });
  useEffect(() => {
    end.current = { drop, cancel, move };
  });

  const dragged = held?.by === 'pointer' ? held.key : undefined;
  const y = useRef(0);
  const pointer = useRef(0);
  useEffect(() => {
    const root = list.current;
    if (!dragged || !root) return;
    let frame = 0;
    /** The place of the pointer among the other rows. */
    const place = () => {
      let to = 0;
      for (const row of root.querySelectorAll<HTMLElement>('[data-reorder]')) {
        if (row.dataset.reorder === dragged) continue;
        const { top, height } = row.getBoundingClientRect();
        if (y.current > top + height / 2) to++;
      }
      end.current.move(dragged, to);
    };
    const scroll = () => {
      const { top, bottom } = root.getBoundingClientRect();
      const by = y.current < top + edge ? -6 : y.current > bottom - edge ? 6 : 0;
      const before = root.scrollTop;
      if (by) root.scrollTop += by;
      if (root.scrollTop !== before) place();
      frame = requestAnimationFrame(scroll);
    };
    // The handle moves in the document with its row, which ends a pointer capture. The window hears every event.
    const follow = (event: globalThis.PointerEvent) => {
      if (event.pointerId !== pointer.current) return;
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
  }, [dragged, list]);

  return {
    held: held?.key,
    /** For a live region inside the dialog. */
    message,
    handle: (key: string) => ({
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (event.button !== 0 || held) return;
        // Safari does not focus a button on press, and the keys belong to the handle.
        event.currentTarget.focus();
        y.current = event.clientY;
        pointer.current = event.pointerId;
        setHeld({ key, by: 'pointer', before: keys });
      },
      onKeyDown(event: KeyboardEvent<HTMLElement>) {
        const mine = held?.key === key && held.by === 'keyboard';
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          if (mine) drop();
          else if (!held) {
            setHeld({ key, by: 'keyboard', before: keys });
            say('picked', key, keys.indexOf(key));
          }
        } else if (mine && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
          event.preventDefault();
          const to = keys.indexOf(key) + (event.key === 'ArrowUp' ? -1 : 1);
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
