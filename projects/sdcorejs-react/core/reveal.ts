/**
 * Show an item of a horizontally scrolling list. Unlike scrollIntoView, this never moves the page.
 * `room` stays free on both sides, for example for a fade that covers the edge.
 */
export function revealInline(list: Element | null | undefined, item: Element | null | undefined, room = 0) {
  if (!list || !item) return;
  const frame = list.getBoundingClientRect();
  const cell = item.getBoundingClientRect();
  const before = cell.left - room - frame.left;
  const after = cell.right + room - frame.right;
  if (before < 0) list.scrollLeft += before;
  else if (after > 0) list.scrollLeft += Math.min(after, before);
}
