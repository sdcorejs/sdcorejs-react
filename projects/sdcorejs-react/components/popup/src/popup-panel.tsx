import { type KeyboardEvent, type ReactNode, type RefObject, useLayoutEffect, useRef } from 'react';

export interface PopupPanelProps {
  id: string;
  className: string;
  autoId?: string;
  /** Accessible name of the dialog. */
  label: string;
  /** `menu` for a list of actions. @defaultValue 'dialog' */
  role?: 'dialog' | 'menu';
  /** Selector of the control inside the panel's parent. The panel opens under it. */
  anchor: string;
  /** Receives focus when the panel opens. Defaults to the first field, then the first control. */
  focused?: RefObject<HTMLElement | null>;
  /** Make the panel at least as wide as its anchor. */
  matchWidth?: boolean;
  /** Cover part of the field when only that shows the whole panel. Otherwise the content scrolls. */
  cover?: boolean;
  /** Keep it outside the component. @defaultValue under the anchor */
  placement?: PopupPlacement;
  close: (returnFocus?: boolean) => void;
  children: ReactNode;
}
export interface PopupPlacement {
  /** @defaultValue 'below' */
  side?: 'below' | 'right';
  /** Selector of an element around the anchor. The panel stays clear of that one. */
  frame?: string;
  /** Pixels between the panel and the anchor or its frame. @defaultValue 6 */
  gap?: number;
  /** Pixels along the edge of the anchor or its frame. */
  shift?: number;
}

/** Beside the anchor. Near the bottom of the window the panel moves up until it fits. */
function positionRight(anchor: HTMLElement, panel: HTMLElement, placement: PopupPlacement) {
  const { gap = 6, shift = 0, frame } = placement;
  const rect = anchor.getBoundingClientRect();
  const { right } = ((frame && anchor.closest(frame)) || anchor).getBoundingClientRect();
  const { clientWidth, clientHeight } = anchor.ownerDocument.documentElement;
  panel.style.maxHeight = clientHeight - 16 + 'px';
  const { width, height } = panel.getBoundingClientRect();
  const low = rect.top + shift + height > clientHeight - 8;
  const top = low ? rect.bottom - shift - height : rect.top + shift;
  panel.style.left = Math.max(8, Math.min(right + gap, clientWidth - width - 8)) + 'px';
  panel.style.top = Math.max(8, Math.min(top, clientHeight - height - 8)) + 'px';
}

function position(
  anchor: HTMLElement,
  panel: HTMLElement,
  matchWidth: boolean,
  cover: boolean,
  limit = Infinity,
  { frame, gap = 6, shift = 0 }: PopupPlacement = {},
) {
  const rect = ((frame && anchor.closest(frame)) || anchor).getBoundingClientRect();
  const { clientWidth, clientHeight } = anchor.ownerDocument.documentElement;
  if (matchWidth) panel.style.minWidth = Math.min(rect.width, clientWidth - 16) + 'px';
  const below = clientHeight - rect.bottom - 14;
  const above = rect.top - 14;
  // Keep the gap from the outline and 8px viewport gutters, even when the anchor grows.
  const down = below >= panel.scrollHeight + 2 || below >= above;
  const needed = panel.scrollHeight + 2;
  let room = down ? below : above;
  if (cover && room < needed && clientHeight - 16 >= needed) room = needed;
  panel.style.maxHeight = Math.min(limit, clientHeight - 16, Math.max(128, room)) + 'px';
  const { width, height } = panel.getBoundingClientRect();
  const top = down ? rect.bottom + gap : rect.top - gap - height;
  panel.style.left = Math.max(8, Math.min(rect.left + shift, clientWidth - width - 8)) + 'px';
  panel.style.top = Math.max(8, Math.min(top, clientHeight - height - 8)) + 'px';
}

// Prevent scrolling ancestors of a top-layer panel when paging on a short screen.
function reveal(panel: HTMLElement, target: HTMLElement) {
  const frame = panel.getBoundingClientRect();
  const cell = target.getBoundingClientRect();
  if (cell.top < frame.top + 4) panel.scrollTop += cell.top - frame.top - 4;
  else if (cell.bottom > frame.bottom - 4) panel.scrollTop += cell.bottom - frame.bottom + 4;
}

const stops = 'button:not(:disabled),input:not(:disabled),a[href],[tabindex="0"]';
/** `popover` value of a top-layer panel, or nothing where the browser lacks the API. */
export const sdPopoverMode =
  typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype
    ? ('manual' as const)
    : undefined;
/**
 * Keeps an open panel in the browser top layer under its anchor, outside every clipping ancestor, while it
 * stays in place in the DOM. Give the panel `popover={sdPopoverMode}` and `position: fixed; inset: auto`.
 */
export function useAnchoredPopover(
  panel: RefObject<HTMLElement | null>,
  anchor: RefObject<HTMLElement | null>,
  open: boolean,
  { matchWidth = false, limit = Infinity }: { matchWidth?: boolean; limit?: number } = {},
) {
  useLayoutEffect(() => {
    const node = panel.current;
    const control = anchor.current;
    if (!open || !node || !control) return;
    node.showPopover?.();
    const move = () => position(control, node, matchWidth, false, limit);
    move();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(move);
    observer?.observe(control);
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
  }, [panel, anchor, open, matchWidth, limit]);
}

/**
 * A non-modal dialog under a field. The browser top layer keeps it above dialogs and outside every
 * clipping ancestor. It stays inside the field in the DOM, so theme variables and blur handling still apply.
 */
export function PopupPanel({
  id,
  className,
  autoId,
  label,
  anchor,
  focused,
  matchWidth = false,
  cover = false,
  placement,
  role = 'dialog',
  close,
  children,
}: PopupPanelProps) {
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = panel.current;
    const control = node?.parentElement?.querySelector<HTMLElement>(anchor);
    if (!node || !control) return;
    node.showPopover?.();
    const move = () =>
      placement?.side === 'right'
        ? positionRight(control, node, placement)
        : position(control, node, matchWidth, cover, Infinity, placement);
    move();
    const initial =
      focused?.current ??
      node.querySelector<HTMLElement>('input:not([type=hidden], :disabled)') ??
      node.querySelector<HTMLElement>(stops);
    initial?.focus({ preventScroll: true });
    if (initial) reveal(node, initial);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(move);
    observer?.observe(control);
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
  }, [focused, anchor, matchWidth, cover, placement]);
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
      const controls = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(stops)).filter(
        (control) => control.tabIndex >= 0,
      );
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
      className={'sd-popup ' + className}
      role={role}
      data-autoid={autoId ? autoId + '-panel' : undefined}
      aria-label={label}
      popover={sdPopoverMode}
      onKeyDown={navigate}
      onFocus={(event) => reveal(event.currentTarget, event.target)}
    >
      {children}
    </div>
  );
}
