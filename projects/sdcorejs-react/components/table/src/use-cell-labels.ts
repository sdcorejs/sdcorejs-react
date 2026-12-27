import { useEffect, useRef, useState } from 'react';
import { fieldValue } from './filter/filter-request.js';
import type { SdTableColumnNormal } from './table.types.js';
import type { CellContext, CellLabels } from './table-adapter.js';

/** The single values in the cells of a column. */
const cellValues = (items: readonly unknown[], field: string) => [
  ...new Set(
    items.flatMap((item) => {
      const value = fieldValue(item, field);
      return (Array.isArray(value) ? value : [value]).filter(
        (entry) => entry !== null && entry !== undefined && entry !== '' && typeof entry !== 'object',
      );
    }),
  ),
];
/** `known` with the labels these rows need as well. A value without an answer stays as it is. */
export async function readLabels<T>(
  columns: readonly SdTableColumnNormal<T>[],
  items: readonly T[],
  known: CellLabels = new Map(),
): Promise<CellLabels> {
  const next = new Map(known);
  await Promise.all(
    columns.map(async (column) => {
      if (column.transform || (column.type !== 'values' && column.type !== 'lazy-values')) return;
      const own = next.get(column.field);
      const missing = cellValues(items, column.field).filter((value) => !own?.has(value));
      const load =
        column.type === 'lazy-values'
          ? column.option.views
          : typeof column.option.items === 'function'
            ? column.option.items
            : undefined;
      if (!missing.length || !load) return;
      try {
        const { valueField, displayField } = column.option;
        const labels = new Map(own ?? []);
        for (const item of await load(missing))
          labels.set(fieldValue(item, valueField), String(fieldValue(item, displayField) ?? ''));
        next.set(column.field, labels);
      } catch {
        /* The values themselves are in the file. */
      }
    }),
  );
  return next;
}

/**
 * Labels of `values` cells whose items come from a loader (called once), and of `lazy-values` cells through
 * `views` (called for values not known yet, once for each set of rows). `lists` holds what the loaders returned.
 */
export function useCellLabels<T>(
  columns: readonly SdTableColumnNormal<T>[],
  items: readonly T[],
): Pick<CellContext, 'labels' | 'lists'> {
  const [labels, setLabels] = useState<CellLabels>(new Map());
  const [lists, setLists] = useState<NonNullable<CellContext['lists']>>(new Map());
  /** The columns whose loader ran. */
  const loaded = useRef(new Set<string>());
  /** What these rows asked for. A value without an answer is asked again with the next rows. */
  const asked = useRef({ items, values: new Set<string>() });
  const known = useRef(labels);
  useEffect(() => {
    known.current = labels;
  }, [labels]);
  useEffect(() => {
    if (asked.current.items !== items) asked.current = { items, values: new Set() };
    const store = (field: string, list: unknown, valueField: string, displayField: string) => {
      // A late answer still has labels.
      if (!Array.isArray(list) || !list.length) return;
      setLabels((current) => {
        const next = new Map(current);
        const own = new Map(next.get(field) ?? []);
        for (const item of list)
          own.set(fieldValue(item, valueField), String(fieldValue(item, displayField) ?? ''));
        next.set(field, own);
        return next;
      });
    };
    for (const column of columns) {
      if (column.type === 'values' && typeof column.option.items === 'function') {
        if (loaded.current.has(column.field)) continue;
        loaded.current.add(column.field);
        const { items: load, valueField, displayField } = column.option;
        Promise.resolve()
          .then(() => load())
          .then((list) => {
            store(column.field, list, valueField, displayField);
            if (Array.isArray(list))
              setLists((current) => new Map(current).set(column.field, list as Record<string, unknown>[]));
          })
          .catch(() => undefined);
      } else if (column.type === 'lazy-values' && column.option.views) {
        const { views, valueField, displayField } = column.option;
        const own = known.current.get(column.field);
        const values = cellValues(items, column.field).filter(
          (value) => !own?.has(value) && !asked.current.values.has(column.field + '|' + String(value)),
        );
        if (!values.length) continue;
        for (const value of values) asked.current.values.add(column.field + '|' + String(value));
        Promise.resolve()
          .then(() => views(values))
          .then((list) => store(column.field, list, valueField, displayField))
          .catch(() => undefined);
      }
    }
  }, [columns, items]);
  return { labels, lists };
}
