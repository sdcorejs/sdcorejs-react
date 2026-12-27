const GAP = 4;
/** To the edge of the window. */
const EDGE = 12;

/** Puts the list below the typed name, or above it when there is more room, and keeps it inside the window. */
export function placeMentions(list: HTMLElement, name: DOMRect) {
  const { offsetWidth, offsetHeight } = list;
  const { clientWidth, clientHeight } = document.documentElement;
  const below = clientHeight - name.bottom - GAP;
  const isAbove = below < offsetHeight && name.top - GAP > below;
  const left = Math.max(EDGE, Math.min(name.left, clientWidth - offsetWidth - EDGE));
  const top = isAbove ? Math.max(0, name.top - GAP - offsetHeight) : name.bottom + GAP;
  list.style.left = `${left}px`;
  list.style.top = `${top}px`;
}
