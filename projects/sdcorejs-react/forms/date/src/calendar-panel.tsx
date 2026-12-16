import { type KeyboardEvent, type ReactNode, type RefObject, useLayoutEffect, useRef } from 'react';

interface CalendarPanelProps {
  id: string;
  kind?: 'date' | 'date-range' | 'datetime' | 'chip-calendar';
  autoId?: string;
  label: string;
  focused: RefObject<HTMLButtonElement | null>;
  close: (returnFocus?: boolean) => void;
  children: ReactNode;
}

function position(row: HTMLElement, panel: HTMLElement) {
  const rect = row.getBoundingClientRect();
  const { clientWidth, clientHeight } = row.ownerDocument.documentElement;
  const below = clientHeight - rect.bottom - 14;
  const above = rect.top - 14;
  // Keep a 6px gap from the outline and 8px viewport gutters, even when the chips wrap.
  const down = below >= panel.scrollHeight + 2 || below >= above;
  const room = down ? below : above;
  panel.style.maxHeight = Math.min(clientHeight - 16, Math.max(128, room)) + 'px';
  const { width, height } = panel.getBoundingClientRect();
  const top = down ? rect.bottom + 6 : rect.top - 6 - height;
  panel.style.left = Math.max(8, Math.min(rect.left, clientWidth - width - 8)) + 'px';
  panel.style.top = Math.max(8, Math.min(top, clientHeight - height - 8)) + 'px';
}

// Prevent scrolling ancestors of a top-layer panel when paging on a short screen.
function reveal(panel: HTMLElement, target: HTMLElement) {
  const frame = panel.getBoundingClientRect();
  const cell = target.getBoundingClientRect();
  if (cell.top < frame.top + 4) panel.scrollTop += cell.top - frame.top - 4;
  else if (cell.bottom > frame.bottom - 4) panel.scrollTop += cell.bottom - frame.bottom + 4;
}

/** Keep focus inside the field hierarchy so choosing days does not trigger blur validation. */
export function CalendarPanel({
  kind = 'chip-calendar',
  id,
  autoId,
  label,
  focused,
  close,
  children,
}: CalendarPanelProps) {
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = panel.current;
    const row = node?.parentElement?.querySelector<HTMLElement>(
      {
        date: '.sd-input__control',
        datetime: '.sd-input__control',
        'date-range': '.sd-date-range__row',
        'chip-calendar': '.sd-chip-field__row',
      }[kind],
    );
    if (!node || !row) return;
    node.showPopover?.();
    const move = () => position(row, node);
    move();
    focused.current?.focus({ preventScroll: true });
    if (focused.current) reveal(node, focused.current);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(move);
    observer?.observe(row);
    observer?.observe(node);
    const doc = node.ownerDocument;
    doc.defaultView?.addEventListener('resize', move);
    doc.addEventListener('scroll', move, true);
    return () => {
      observer?.disconnect();
      doc.defaultView?.removeEventListener('resize', move);
      doc.removeEventListener('scroll', move, true);
      node.hidePopover?.();
    };
  }, [focused, kind]);
  useLayoutEffect(() => {
    const field = panel.current?.parentElement;
    if (!field) return;
    const doc = field.ownerDocument;
    function outside(e: Event) {
      if (field && !e.composedPath().includes(field)) close();
    }
    doc.addEventListener('pointerdown', outside, true);
    doc.addEventListener('click', outside, true);
    return () => {
      doc.removeEventListener('pointerdown', outside, true);
      doc.removeEventListener('click', outside, true);
    };
  }, [close]);
  function navigate(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    } else if (e.key === 'Tab') {
      const controls = Array.from(
        e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)'),
      ).filter((button) => button.tabIndex >= 0);
      const first = controls[0],
        last = controls.at(-1);
      if (e.target === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    }
  }
  return (
    <div
      id={id}
      ref={panel}
      className={'sd-month sd-' + kind + '-panel'}
      role="dialog"
      data-autoid={autoId ? autoId + '-panel' : undefined}
      aria-label={label}
      popover={
        typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype ? 'manual' : undefined
      }
      onKeyDown={navigate}
      onFocus={(event) => reveal(event.currentTarget, event.target)}
    >
      {children}
    </div>
  );
}
