// Adapted from SDCoreJS Angular v19 at 085d4788d (components/file-explorer/src/file-explorer-actions.ts), MIT.
import type { ReactNode } from 'react';
import type { SdButtonColor, SdButtonType } from '../../button/index.js';
import type {
  SdFileExplorerAction,
  SdFileExplorerActionAppearance,
  SdFileExplorerActionGroupDefinition,
  SdFileExplorerActionLeafDefinition,
  SdFileExplorerState,
} from './file-explorer.types.js';

type Leaf<T> = SdFileExplorerActionLeafDefinition<T>;
type Group<T> = SdFileExplorerActionGroupDefinition<T>;

interface Shown<T> extends Pick<SdFileExplorerActionAppearance<T>, 'prefixIcon' | 'suffixIcon' | 'fontSet'> {
  /** The place in the list you gave. It stays when a neighbour hides. */
  key: string;
  title: string | undefined;
  tooltip: string | undefined;
  /** The title, or the tooltip without one. */
  label: string;
  /** Only what the action says itself. */
  color: SdButtonColor | undefined;
  type: SdButtonType | undefined;
  disabled: boolean;
  loading: boolean;
}
export interface ShownLeaf<T> extends Shown<T> {
  leaf: Leaf<T>;
  children?: undefined;
}
export interface ShownGroup<T> extends Shown<T> {
  group: Group<T>;
  children: ShownLeaf<T>[];
}
export type ShownAction<T> = ShownLeaf<T> | ShownGroup<T>;

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value : undefined);
const holds = <T>(state: SdFileExplorerState<T> | undefined, context: T) =>
  typeof state === 'function' ? !!state(context) : !!state;

const warned = new WeakSet<object>();
/** Why an action cannot be drawn. The types refuse these shapes, plain JavaScript does not. */
function problem(definition: unknown, inside: boolean): string | undefined {
  if (!definition || typeof definition !== 'object') return 'is not an action';
  const { click, onClick, children, title, tooltip } = definition as Record<string, unknown>;
  const runs = typeof click === 'function' || typeof onClick === 'function';
  if (children != null) {
    if (!Array.isArray(children)) return 'has `children` that are not a list';
    if (inside) return 'is a menu inside a menu';
    if (runs) return 'has `onClick` and `children`; a group only opens its menu';
  } else if (!runs) return 'needs `onClick` or `children`';
  if (!text(title) && !text(tooltip)) return 'needs a `title` or a `tooltip`';
}
function usable(definition: unknown, inside: boolean, path: string): boolean {
  const reason = problem(definition, inside);
  if (!reason) return true;
  if (definition && typeof definition === 'object' && !warned.has(definition)) {
    warned.add(definition);
    console.warn(`[SdFileExplorer] ${path} is left out: it ${reason}.`);
  }
  return false;
}

function show<T>(definition: SdFileExplorerAction<T>, key: number, context: T): Shown<T> {
  const title = text(definition.title);
  const tooltip = text(definition.tooltip);
  return {
    key: String(key),
    title,
    tooltip,
    label: (title ?? tooltip)!,
    prefixIcon: definition.prefixIcon,
    suffixIcon: definition.suffixIcon,
    fontSet: definition.fontSet,
    color: definition.color,
    type: definition.type,
    disabled: holds(definition.disabled, context),
    loading: holds(definition.loading, context),
  };
}

/** The actions to draw for these files or this folder, in the order of the list. */
export function shownActions<T>(
  actions: readonly SdFileExplorerAction<T>[] | null | undefined,
  context: T,
  source: string,
): ShownAction<T>[] {
  if (!Array.isArray(actions)) return [];
  return actions.flatMap((definition: SdFileExplorerAction<T>, index): ShownAction<T>[] => {
    const path = `${source}[${index}]`;
    if (!usable(definition, false, path) || holds(definition.hidden, context)) return [];
    const shown = show(definition, index, context);
    if (!definition.children) return [{ ...shown, leaf: definition as Leaf<T> }];
    const group = definition as Group<T>;
    const children = group.children.flatMap((leaf, place) =>
      usable(leaf, true, `${path}.children[${place}]`) && !holds(leaf.hidden, context)
        ? [{ ...show(leaf, place, context), leaf }]
        : [],
    );
    return children.length
      ? [{ ...shown, prefixIcon: shown.prefixIcon ?? ('more_vert' as ReactNode), group, children }]
      : [];
  });
}

/** Whether a selection leads anywhere. A rule for `hidden` can still let the action show for another selection. */
export function canAct<T>(actions: readonly SdFileExplorerAction<T>[]): boolean {
  return actions.some((definition) => {
    if (problem(definition, false) || definition.hidden === true) return false;
    const children = definition.children as readonly Leaf<T>[] | undefined;
    return !children || children.some((leaf) => !problem(leaf, true) && leaf.hidden !== true);
  });
}
/** Asked again at the press, because the page can be a moment behind. */
export const blocked = <T>(action: SdFileExplorerAction<T>, context: T) =>
  holds(action.hidden, context) || holds(action.disabled, context) || holds(action.loading, context);
export const isBusy = <T>(actions: readonly ShownAction<T>[]) =>
  actions.some(({ loading, children }) => loading || children?.some((child) => child.loading));
export function runAction<T>(leaf: Leaf<T>, group: Group<T> | undefined, context: T) {
  if ((group && blocked(group, context)) || blocked(leaf, context)) return;
  (leaf.onClick ?? leaf.click)?.(context);
}
