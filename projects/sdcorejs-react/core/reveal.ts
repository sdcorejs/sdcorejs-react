/** Show an item of a horizontally scrolling list. Unlike scrollIntoView, this never moves the page. */
export function revealInline(list: Element | null | undefined, item: Element | null | undefined) {
  if (!list || !item) return;
  const frame = list.getBoundingClientRect();
  const cell = item.getBoundingClientRect();
  if (cell.left < frame.left) list.scrollLeft += cell.left - frame.left;
  else if (cell.right > frame.right)
    list.scrollLeft += Math.min(cell.right - frame.right, cell.left - frame.left);
}
