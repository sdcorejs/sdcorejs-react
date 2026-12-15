import { useState } from 'react';
import { Checkbox, Radio, type TableColumnType } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import type { TablePage, TableRow } from './table-data.js';
import type { SdTableOption } from './table.types.js';

function reconcile<T>(option: SdTableOption<T>, page?: TablePage<T>, previous?: Map<string, T>) {
  const selector = option.selector;
  const values = new Map(selector?.preserveSelection ? previous : undefined);
  for (const { key, item } of page?.rows ?? []) {
    if (values.has(key) || ((!selector?.single || !values.size) && selector?.defaultSelected?.(item)))
      values.set(key, item);
  }
  return { option, page, values };
}
export function useTableSelection<T>(option: SdTableOption<T>, page?: TablePage<T>, offset = 0) {
  const { t } = useSdI18n();
  const [selection, setSelection] = useState(() => reconcile(option, page));
  if (selection.page !== page || selection.option !== option)
    setSelection(reconcile(option, page, selection.option === option ? selection.values : undefined));
  const { values } = selection;
  const selectedItems = [...values.values()];
  const selector = option.selector;
  const rows = page?.rows ?? [];
  const disabled = new Set(
    rows.filter((row) => selector?.disabled?.(row.item, selectedItems)).map((row) => row.key),
  );
  const enabled = rows.filter((row) => !disabled.has(row.key));
  const all = enabled.length > 0 && enabled.every((row) => values.has(row.key));

  function change(row?: TableRow<T>) {
    const next = new Map(selector?.single ? undefined : values);
    const targets = row ? [row] : enabled;
    for (const target of targets) {
      if (!selector?.single && (row ? values.has(target.key) : all)) next.delete(target.key);
      else next.set(target.key, target.item);
    }
    setSelection({ ...selection, values: next });
    const items = selector?.preserveSelection
      ? [...next.values()]
      : rows.filter((r) => next.has(r.key)).map((r) => r.item);
    if (row) selector?.onSelect?.(row.item, items);
    else selector?.onSelectAll?.(items);
  }
  const column: TableColumnType<TableRow<T>> = {
    key: 'selection',
    width: 48,
    title: selector?.single ? null : (
      <Checkbox
        aria-label={t('core.component.table.mobile.select-page')}
        checked={all}
        disabled={!enabled.length}
        indeterminate={!all && enabled.some((r) => values.has(r.key))}
        onChange={() => change()}
      />
    ),
    render: (_, row, index) => {
      const Choice = selector?.single ? Radio : Checkbox;
      return (
        <Choice
          aria-label={t('core.component.table.mobile.select-row', {
            row: t('core.component.table.mobile.row', { index: offset + index + 1 }),
          })}
          checked={values.has(row.key)}
          disabled={disabled.has(row.key)}
          onChange={() => change(row)}
        />
      );
    },
  };
  return { selectedItems, column: selector?.visible ? column : undefined };
}
