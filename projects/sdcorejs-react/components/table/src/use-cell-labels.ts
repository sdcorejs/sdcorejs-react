import { useEffect, useRef, useState } from 'react';
import { fieldValue } from './filter/filter-request.js';
import type { SdTableColumnNormal } from './table.types.js';
import type { CellContext, CellLabels } from './table-adapter.js';

/**
 * Labels of `values` cells whose items come from a loader (called once), and of `lazy-values` cells through
 * `views` (called for values not known yet). `lists` holds what the loaders returned.
 */
export function useCellLabels<T>(
  columns: readonly SdTableColumnNormal<T>[],
  items: readonly T[],
): Pick<CellContext, 'labels' | 'lists'> {
  const [labels, setLabels] = useState<CellLabels>(new Map());
  const [lists, setLists] = useState<NonNullable<CellContext['lists']>>(new Map());
  const requested = useRef(new Set<string>());
  const known = useRef(labels);
  useEffect(() => {
    known.current = labels;
  }, [labels]);
  useEffect(() => {
    let active = true;
    const store = (field: string, list: unknown, valueField: string, displayField: string) => {
      if (!active || !Array.isArray(list) || !list.length) return;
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
        if (requested.current.has(column.field)) continue;
        requested.current.add(column.field);
        const { items: load, valueField, displayField } = column.option;
        Promise.resolve()
          .then(() => load())
          .then((list) => {
            store(column.field, list, valueField, displayField);
            if (active && Array.isArray(list))
              setLists((current) => new Map(current).set(column.field, list as Record<string, unknown>[]));
          })
          .catch(() => undefined);
      } else if (column.type === 'lazy-values' && column.option.views) {
        const { views, valueField, displayField } = column.option;
        const own = known.current.get(column.field);
        const values = [
          ...new Set(
            items.flatMap((item) => {
              const value = fieldValue(item, column.field);
              return (Array.isArray(value) ? value : [value]).filter(
                (entry) => entry !== null && entry !== undefined && entry !== '' && typeof entry !== 'object',
              );
            }),
          ),
        ].filter((value) => !own?.has(value) && !requested.current.has(column.field + '|' + String(value)));
        if (!values.length) continue;
        for (const value of values) requested.current.add(column.field + '|' + String(value));
        Promise.resolve()
          .then(() => views(values))
          .then((list) => store(column.field, list, valueField, displayField))
          .catch(() => undefined);
      }
    }
    return () => {
      active = false;
    };
  }, [columns, items]);
  return { labels, lists };
}
