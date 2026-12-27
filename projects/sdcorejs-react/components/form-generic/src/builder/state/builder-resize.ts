// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/canvas/canvas), MIT.
import { isGroup, isUnknown, type BuilderItem } from './builder-document.js';
import { GRID_COLUMNS, itemSpan } from './builder-layout.js';
import type { FormBuilderStore } from './builder-store.js';

/** A field that is narrower cannot be used. */
export const MIN_SPAN = 2;

/**
 * Drags the edge of a field, in whole columns and for the device on show. The schema changes once, on the release.
 * Escape changes nothing.
 */
export function startResize(
  event: PointerEvent,
  item: BuilderItem,
  cell: HTMLElement,
  store: FormBuilderStore,
) {
  const row = cell.parentElement;
  if (event.button !== 0 || !row || store.state.resize || isGroup(item) || isUnknown(item)) return;
  event.preventDefault();
  const mode = store.state.viewport;
  const start = itemSpan(item, mode);
  const column = row.clientWidth / GRID_COLUMNS || 1;
  const { left } = cell.getBoundingClientRect();
  const { id } = item;
  store.select(id);
  store.set({ resize: { id, span: start, mode } });

  const ours = (next: PointerEvent) => next.pointerId === event.pointerId;
  const move = (next: PointerEvent) => {
    if (!ours(next)) return;
    next.preventDefault();
    const span = Math.min(GRID_COLUMNS, Math.max(MIN_SPAN, Math.round((next.clientX - left) / column)));
    if (store.state.resize?.span !== span) store.set({ resize: { id, span, mode } });
  };
  const finish = (commit: boolean) => {
    window.removeEventListener('pointermove', move, true);
    window.removeEventListener('pointerup', up, true);
    window.removeEventListener('pointercancel', cancel, true);
    window.removeEventListener('keydown', escape, true);
    const span = store.state.resize?.span;
    store.set({ resize: null });
    if (commit && span !== undefined && span !== start) store.setSpan(id, span, mode);
  };
  const up = (next: PointerEvent) => ours(next) && finish(true);
  const cancel = (next: PointerEvent) => ours(next) && finish(false);
  const escape = (next: KeyboardEvent) => {
    if (next.key !== 'Escape') return;
    next.preventDefault();
    next.stopPropagation();
    finish(false);
  };
  window.addEventListener('pointermove', move, true);
  window.addEventListener('pointerup', up, true);
  window.addEventListener('pointercancel', cancel, true);
  window.addEventListener('keydown', escape, true);
}
