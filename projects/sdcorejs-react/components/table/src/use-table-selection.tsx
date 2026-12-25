import { useState } from 'react';
import { Checkbox, Radio } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import { dataKey, type TableRow } from './table-data.js';
import type { RowColumn } from './table-line-cells.js';
import type { SdTableOption } from './table.types.js';

function reconcile<T>(
  option: SdTableOption<T>,
  view: unknown,
  rows: readonly TableRow<T>[],
  previous?: Map<string, T>,
) {
  const selector = option.selector;
  const values = new Map(selector?.preserveSelection ? previous : undefined);
  for (const { key, item } of rows) {
    if (values.has(key) || ((!selector?.single || !values.size) && selector?.defaultSelected?.(item)))
      values.set(key, item);
  }
  return { option, view, values };
}
export function useTableSelection<T>({
  option,
  view,
  rows,
  shown,
  label,
}: {
  option: SdTableOption<T>;
  /** Changes with the filter, the page, the sort and each read: the selection starts over. */
  view: unknown;
  /** Every row the page knows. */
  rows: readonly TableRow<T>[];
  /** The rows on screen, for the checkbox in the header. */
  shown: readonly TableRow<T>[];
  label: (row: TableRow<T>) => string;
}) {
  const { t } = useSdI18n();
  const [selection, setSelection] = useState(() => reconcile(option, view, rows));
  if (selection.view !== view || selection.option !== option)
    setSelection(reconcile(option, view, rows, selection.option === option ? selection.values : undefined));
  const { values } = selection;
  const selectedItems = [...values.values()];
  const selector = option.selector;
  const disabled = new Set(
    rows.filter((row) => selector?.disabled?.(row.item, selectedItems)).map((row) => row.key),
  );
  /** How much of a set of rows is selected. */
  function stateOf(targets: readonly TableRow<T>[]) {
    const enabled = targets.filter((row) => !disabled.has(row.key));
    const count = enabled.filter((row) => values.has(row.key)).length;
    const all = count > 0 && count === enabled.length;
    return { enabled, all, some: count > 0 && !all };
  }
  function store(next: Map<string, T>) {
    setSelection({ ...selection, values: next });
    return selector?.preserveSelection
      ? [...next.values()]
      : rows.filter((row) => next.has(row.key)).map((row) => row.item);
  }
  function change(row: TableRow<T>) {
    const next = new Map(selector?.single ? undefined : values);
    if (!selector?.single && values.has(row.key)) next.delete(row.key);
    else next.set(row.key, row.item);
    const items = store(next);
    selector?.onSelect?.(row.item, items);
  }
  function changeAll(targets: readonly TableRow<T>[]) {
    const { enabled, all } = stateOf(targets);
    if (!enabled.length) return;
    const next = new Map(values);
    for (const { key, item } of enabled) {
      if (all) next.delete(key);
      else next.set(key, item);
    }
    const items = store(next);
    selector?.onSelectAll?.(items);
  }
  /** From code: no event, because the caller knows. */
  function select(items: readonly T[], selected: boolean) {
    setSelection((current) => {
      const next = new Map(current.values);
      for (const item of items) {
        const known = rows.find((row) => row.item === item)?.key ?? dataKey(item, option.rowKey);
        const key = known ?? [...next].find(([, value]) => value === item)?.[0];
        if (!key) continue;
        if (!selected) next.delete(key);
        else if (selector?.preserveSelection || rows.some((row) => row.key === key)) {
          if (selector?.single) next.clear();
          next.set(key, item);
        }
      }
      return { ...current, values: next };
    });
  }
  function clear() {
    setSelection({ ...selection, values: new Map() });
    selector?.onSelectAll?.([]);
  }
  const visible = !!selector?.visible;
  const several = visible && !selector?.single;
  const box = (targets: readonly TableRow<T>[], name: string) => {
    const { enabled, all, some } = stateOf(targets);
    return (
      <Checkbox
        aria-label={name}
        checked={all}
        disabled={!enabled.length}
        indeterminate={some}
        onChange={() => changeAll(targets)}
      />
    );
  };
  const all = several ? box(shown, t('core.component.table.mobile.select-page')) : null;
  const Choice = selector?.single ? Radio : Checkbox;
  const choice = (row: TableRow<T>) => (
    <Choice
      aria-label={t('core.component.table.mobile.select-row', { row: label(row) })}
      checked={values.has(row.key)}
      disabled={disabled.has(row.key)}
      onChange={() => change(row)}
    />
  );
  const column: RowColumn<T> = {
    key: 'selection',
    width: 44,
    className: 'sd-table__selection',
    title: all,
    render: (_, { row }) => choice(row),
  };
  return {
    selectedItems,
    select,
    clear,
    has: (row: TableRow<T>) => values.has(row.key),
    all,
    choice: visible ? choice : undefined,
    /** A tap on a phone card. */
    toggle: (row: TableRow<T>) => {
      if (visible && !disabled.has(row.key) && !(selector?.single && values.has(row.key))) change(row);
    },
    column: visible ? column : undefined,
    stateOf,
    changeAll: several ? changeAll : undefined,
    /** The checkbox of a row group. */
    group: several
      ? (targets: readonly TableRow<T>[], group: string) =>
          box(targets, t('core.component.table.select-group', { group }))
      : undefined,
  };
}
