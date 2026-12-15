import type { SdSegmentedItem, SdSegmentedModel, SdSegmentedValue } from './segmented.model.js';

export function invalidItems(items: readonly SdSegmentedItem[]) {
  const seen = new Set<SdSegmentedValue>();
  for (const item of items) {
    if (!item || typeof item.label !== 'string' || !item.label.trim() || seen.has(item.value)) return true;
    const value = item.value;
    if (typeof value !== 'string' && typeof value !== 'boolean' && !Number.isFinite(value)) return true;
    seen.add(value);
  }
  return false;
}

export function selectedValues<T extends SdSegmentedValue>(
  model: SdSegmentedModel<T>,
  multiple: boolean,
): readonly T[] {
  if (model == null) return [];
  if (typeof model === 'object') return multiple ? model : [];
  return [model];
}

/** Move only the active track axis and reserve the settled ring even during transitions. */
export function revealChoice(button: HTMLElement, vertical: boolean) {
  const track = button.parentElement;
  if (!track || button.ownerDocument.activeElement !== button || !track.scrollBy) return;
  const style = getComputedStyle(button);
  function px(token: string, fallback: number) {
    const value = parseFloat(style.getPropertyValue(token));
    return Number.isFinite(value) ? value : fallback;
  }
  const ring = Math.max(
    0,
    px('--sd-focus-ring-width', 2) + px('--sd-segmented-ring-offset', 1),
    style.outlineStyle === 'none' ? 0 : px('outline-width', 0) + px('outline-offset', 0),
  );
  const box = track.getBoundingClientRect();
  const item = button.getBoundingClientRect();
  const start = vertical ? box.top + track.clientTop : box.left + track.clientLeft;
  const before = (vertical ? item.top : item.left) - ring - start;
  const after = (vertical ? item.bottom - track.clientHeight : item.right - track.clientWidth) + ring - start;
  const delta = before < 0 ? Math.floor(before) : after > 0 ? Math.ceil(after) : 0;
  if (delta)
    track.scrollBy(vertical ? { top: delta, behavior: 'instant' } : { left: delta, behavior: 'instant' });
}
