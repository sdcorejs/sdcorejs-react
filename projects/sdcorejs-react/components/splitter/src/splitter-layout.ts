import type { SplitterLayoutState, SplitterPanelUnit } from './splitter.model.js';

/** One panel with its declared limits and current state. `last` is the size to restore after a fold. */
export interface Panel {
  readonly id: string | number;
  readonly unit: SplitterPanelUnit;
  readonly minSize: number;
  readonly maxSize?: number;
  readonly collapsible: boolean;
  readonly declared: number;
  readonly size: number;
  readonly collapsed: boolean;
  readonly last: number;
}
export type Panels = readonly Panel[];

const tiny = 1e-9;
/** Change one panel. The list keeps its identity when nothing changed. */
function change(panels: Panels, index: number, update: (panel: Panel) => Partial<Panel> | undefined) {
  const panel = panels[index];
  const patch = panel && update(panel);
  return patch ? panels.map((other) => (other === panel ? { ...other, ...patch } : other)) : panels;
}

export function collapse(panels: Panels, index: number): Panels {
  return change(panels, index, ({ collapsible, collapsed, size, last }) =>
    collapsible && !collapsed ? { collapsed: true, last: size > 0 ? size : last } : undefined,
  );
}
/** The size a folded panel opens with. */
const openSize = ({ last, minSize, declared }: Panel) => (last > 0 ? last : minSize > 0 ? minSize : declared);
export function expand(panels: Panels, index: number): Panels {
  return change(panels, index, (panel) =>
    panel.collapsed ? { collapsed: false, size: openSize(panel) } : undefined,
  );
}
export function resize(panels: Panels, index: number, size: number): Panels {
  return change(panels, index, ({ minSize, maxSize = Infinity }) => ({
    size: Math.min(Math.max(size, minSize), maxSize),
  }));
}
export function reset(panels: Panels): Panels {
  return panels.map((panel) => ({ ...panel, size: panel.declared, last: panel.declared, collapsed: false }));
}
/** Apply a stored layout by id. A numeric id is a position. A changed unit makes the size meaningless. */
export function restore(panel: Panel, layout: SplitterLayoutState | null | undefined): Panel {
  const match = layout?.panels?.find((entry) => entry.id === panel.id);
  if (!match || match.unit !== panel.unit || !(match.size >= 0)) return panel;
  return { ...panel, size: match.size, last: match.size || panel.last, collapsed: !!match.collapsed };
}
/** A folded panel reports the size it opens with, so a stored layout can open it again. */
export function toLayout(panels: Panels): SplitterLayoutState {
  return {
    v: 1,
    panels: panels.map((panel) => {
      const { id, size, unit, collapsed } = panel;
      return { id, size: collapsed && !(size > 0) ? openSize(panel) : size, unit, collapsed };
    }),
  };
}
export function sameLayout({ panels }: SplitterLayoutState, { panels: others }: SplitterLayoutState) {
  return (
    panels.length === others.length &&
    panels.every((panel, index) => {
      const other = others[index];
      return (
        panel.id === other?.id &&
        panel.size === other.size &&
        panel.unit === other.unit &&
        panel.collapsed === other.collapsed
      );
    })
  );
}

/**
 * Move the handle after `index` by a pixel distance. Dragging far below the minimum folds a
 * collapsible panel, and dragging back past the minimum opens it. Returns the distance used.
 */
export function drag(
  panels: Panels,
  index: number,
  distance: number,
  container: number,
  snap: number,
): [Panels, number] {
  const before = panels[index];
  const after = panels[index + 1];
  if (!before || !after) return [panels, 0];
  const open = panels.filter((panel) => !panel.collapsed);
  const sum = (unit: SplitterPanelUnit) =>
    open.reduce((total, panel) => total + (panel.unit === unit ? panel.size : 0), 0);
  const free = Math.max(container - sum('px'), 0);
  const weight = sum('flex');
  const pixels = (panel: Panel, size: number) =>
    panel.unit === 'px' ? size : (free * size) / Math.max(weight, tiny);

  if (before.collapsed || after.collapsed) {
    const least = pixels(before, before.minSize);
    if (before.collapsed && before.collapsible && distance > 0 && distance >= least)
      return [expand(panels, index), least || distance];
    const most = pixels(after, after.minSize);
    if (after.collapsed && after.collapsible && distance < 0 && -distance >= most)
      return [expand(panels, index + 1), -most || distance];
    return [panels, 0];
  }
  const left = pixels(before, before.size);
  const right = pixels(after, after.size);
  const leftMin = pixels(before, before.minSize);
  const rightMin = pixels(after, after.minSize);
  if (before.collapsible && leftMin > 0 && left + distance < leftMin * snap)
    return [collapse(panels, index), -left];
  if (after.collapsible && rightMin > 0 && right - distance < rightMin * snap)
    return [collapse(panels, index + 1), right];

  const leftMax = before.maxSize === undefined ? Infinity : pixels(before, before.maxSize);
  const rightMax = after.maxSize === undefined ? Infinity : pixels(after, after.maxSize);
  const used = Math.min(
    Math.max(distance, leftMin - left, right - rightMax),
    leftMax - left,
    right - rightMin,
  );
  if (!used) return [panels, 0];
  const nextFree = Math.max(free - (before.unit === 'px' ? used : 0) + (after.unit === 'px' ? used : 0), 0);
  const size = (panel: Panel, next: number) => {
    if (panel.unit === 'px') return next;
    if (nextFree <= tiny || weight <= tiny)
      return Math.max(panel.size, panel.last, panel.declared, panel.minSize, tiny);
    return Math.max(next, 0) * (weight / nextFree);
  };
  return [
    panels.map((panel, i) =>
      i === index
        ? { ...panel, size: size(panel, left + used) }
        : i === index + 1
          ? { ...panel, size: size(panel, right - used) }
          : panel,
    ),
    used,
  ];
}
