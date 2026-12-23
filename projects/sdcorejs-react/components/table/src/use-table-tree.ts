// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/table.component.ts, onTreeToggle), MIT.
import { useMemo, useState } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { useOptionalSdServices } from '../../../services/provider.js';
import type { TablePage, TableRow } from './table-data.js';
import type { SdTableOption } from './table.types.js';

const none: never[] = [];
type Choices = ReadonlyMap<string, boolean>;
interface TreeState<T> {
  option: SdTableOption<T>;
  /** What the user opened and closed, by row key. It lives as long as the option. */
  choices: Choices;
  /** The same while a filter shows only a part of the tree. The next result starts open again. */
  filtered: { view: unknown; choices: Choices };
  /** Children of a lazy tree. They belong to the rows of one read. */
  read: { by: unknown; children: ReadonlyMap<TableRow<T>, TableRow<T>[] | 'loading'> };
}
const start = <T>(option: SdTableOption<T>): TreeState<T> => ({
  option,
  choices: new Map(),
  filtered: { view: undefined, choices: new Map() },
  read: { by: undefined, children: new Map() },
});

/** The rows of a tree: which are open, and the children that a lazy tree read. */
export function useTableTree<T extends object>({
  option,
  page,
  view,
  source,
  prepare,
}: {
  option: SdTableOption<T>;
  page?: TablePage<T>;
  /** Changes with the filter, the page and the sort. */
  view: unknown;
  /** Changes with each read of the table. */
  source: unknown;
  prepare: (items: T[]) => Promise<TableRow<T>[]>;
}) {
  const { t } = useSdI18n();
  const notify = useOptionalSdServices()?.notify;
  const [stored, setState] = useState(() => start(option));
  const state = stored.option === option ? stored : start(option);
  const { tree } = option;
  const keep = page?.keep;
  const read = state.read.by === source ? state.read.children : undefined;
  const filtered = state.filtered.view === view ? state.filtered.choices : undefined;
  const { choices } = state;
  const shape = useMemo(() => {
    if (!tree) return;
    const all = (row: TableRow<T>) => {
      const later = read?.get(row);
      return row.children?.length ? row.children : Array.isArray(later) ? later : none;
    };
    const children = (row: TableRow<T>) => (keep ? all(row).filter((child) => keep(child)) : all(row));
    const unread = (row: TableRow<T>) =>
      tree.loadType === 'lazy' &&
      !row.children?.length &&
      !Array.isArray(read?.get(row)) &&
      (tree.hasChildren?.(row.item) ?? true);
    const byDefault = (level: number) => {
      const expanded = tree.loadType === 'static' && tree.defaultExpanded;
      return typeof expanded === 'number' ? level < expanded : !!expanded;
    };
    return {
      all,
      children,
      shown: children,
      unread,
      branch: (row: TableRow<T>) => children(row).length > 0 || unread(row),
      open: (row: TableRow<T>, level: number) =>
        keep ? (filtered?.get(row.key) ?? true) : (choices.get(row.key) ?? byDefault(level)),
      loading: (row: TableRow<T>) => read?.get(row) === 'loading',
      maxDepth: tree.maxDepth,
    };
  }, [tree, read, keep, filtered, choices]);

  const change = (update: (state: TreeState<T>) => TreeState<T>) =>
    setState((current) => update(current.option === option ? current : start(option)));
  const choose = (row: TableRow<T>, open: boolean) =>
    change((current) => {
      if (!keep) return { ...current, choices: new Map(current.choices).set(row.key, open) };
      const before = current.filtered.view === view ? current.filtered.choices : undefined;
      return { ...current, filtered: { view, choices: new Map(before).set(row.key, open) } };
    });
  /** The answer is dropped when the table read its rows again meanwhile. */
  const store = (row: TableRow<T>, value: TableRow<T>[] | 'loading' | undefined, first = false) =>
    change((current) => {
      if (!first && current.read.by !== source) return current;
      const children = new Map(current.read.by === source ? current.read.children : undefined);
      if (value) children.set(row, value);
      else children.delete(row);
      const opens = Array.isArray(value) && value.length > 0;
      return {
        ...current,
        read: { by: source, children },
        choices: opens ? new Map(current.choices).set(row.key, true) : current.choices,
      };
    });
  async function toggle(row: TableRow<T>, open: boolean) {
    if (!tree || !shape || shape.loading(row)) return;
    if (tree.loadType !== 'lazy' || !shape.unread(row)) {
      choose(row, open);
      return;
    }
    store(row, 'loading', true);
    try {
      const items = await tree.onExpandChildren(row.item);
      store(row, await prepare(Array.isArray(items) ? items : []));
    } catch (error) {
      store(row, undefined);
      console.error(error);
      notify?.warning(t('core.component.table.error-occurred'));
    }
  }
  return { shape, toggle };
}
