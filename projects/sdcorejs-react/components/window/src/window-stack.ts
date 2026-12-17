/** An open window. The stack places the windows of one page side by side from its end edge. */
export interface StackedWindow {
  readonly id: string;
  readonly panel: HTMLElement;
  readonly width: string;
  readonly minimized: boolean;
  readonly fullscreen: boolean;
}
interface Stack {
  readonly windows: readonly StackedWindow[];
  readonly active?: string;
}

const gutter = 8;
export const stripWidth = 300;
const empty: Stack = { windows: [] };

// Only an open window is listed, so nothing outlives the components that use it.
let stack = empty;
const listeners = new Set<() => void>();
function update(next: Stack) {
  stack = next;
  for (const listener of listeners) listener();
}

export const windowStack = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  read: () => stack,
  readServer: () => empty,
  /** Add a window, or change its size in place. */
  set(entry: StackedWindow) {
    const known = stack.windows.some(({ id }) => id === entry.id);
    update({
      ...stack,
      windows: known
        ? stack.windows.map((other) => (other.id === entry.id ? entry : other))
        : [...stack.windows, entry],
    });
  },
  remove(id: string) {
    update({
      windows: stack.windows.filter((entry) => entry.id !== id),
      active: stack.active === id ? undefined : stack.active,
    });
  },
  activate(id: string) {
    if (stack.active !== id) update({ ...stack, active: id });
  },
};

/** CSS size and position. Percentages follow the page, so resizing needs no measurement. */
export function placement({ windows, active }: Stack, id: string) {
  const index = windows.findIndex((entry) => entry.id === id);
  const own = windows[index];
  if (!own) return undefined;
  const limit = `100% - ${gutter * 2}px`;
  const width = ({ minimized, width: requested }: StackedWindow) =>
    `min(${minimized ? stripWidth + 'px' : requested}, ${limit})`;
  const fills = own.fullscreen && !own.minimized;
  // Windows after the last free place overlap at the far edge. Focus raises one of them.
  const before = windows
    .slice(0, index)
    .filter((entry) => !entry.fullscreen || entry.minimized)
    .map((entry) => ` + ${width(entry)} + ${gutter}px`)
    .join('');
  return {
    width: fills ? `calc(${limit})` : width(own),
    insetInlineEnd: fills
      ? `${gutter}px`
      : `min(${gutter}px${before}, max(${gutter}px, 100% - ${width(own)} - ${gutter}px))`,
    // Below the modal layer. Popups of a control inside the window stay above both.
    zIndex: active === id || (!active && fills) ? 999 : 998,
  };
}
