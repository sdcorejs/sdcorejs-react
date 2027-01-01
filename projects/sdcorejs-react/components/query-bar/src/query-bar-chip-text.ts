// Adapted from SDCoreJS Angular v19 at f10b97102 (components/query-bar/src/query-bar-chip-text.ts and
// components/inline-value-chip/inline-value-chip.component.ts), MIT.
import { useEffect, useRef, useState } from 'react';
import { Utilities } from '@sdcorejs/utils/fns';
import type { Filter, Operator } from '@sdcorejs/utils/models';
import { decimalOf, readNumberText } from '../../../forms/models/src/number-text.js';
import { SD_QUERY_NO_DATA_OPERATORS, type SdQueryField } from './query-bar.model.js';

const DATE_FORMAT = 'dd/MM/yyyy';
const DATETIME_FORMAT = 'dd/MM/yyyy HH:mm';
const hasValue = (value: unknown) => value !== null && value !== undefined && value !== '';

/** A number typed on a chip, in the way the language writes it or in the other one. NaN when it is not a number. */
export const readChipNumber = (text: string, locale: string): number =>
  Number(readNumberText(text, decimalOf(locale)) ?? NaN);

/** A number as the language writes it, with every decimal: the chip reads this text back when it closes. */
export function chipNumberText(data: unknown, locale: string): string {
  if (!hasValue(data)) return '';
  // A link or a saved filter keeps a number as text in the way of code: `12.5` is 12.5 in every language.
  const own = Number(data);
  const number = Number.isFinite(own) ? own : readChipNumber(String(data), locale);
  return Number.isFinite(number)
    ? number.toLocaleString(locale, { maximumFractionDigits: 20 })
    : String(data);
}

export interface QueryChipTextContext {
  t: (key: never, params?: Record<string, string | number>) => string;
  toFormat: (value: unknown, format: string) => string;
  /** Labels of `values` / `lazy-values` values, by field key. */
  labels?: ReadonlyMap<unknown, string>;
  /** Only the first of several values. The chip shows the count beside it. */
  separateCount?: boolean;
}

const read = (item: unknown, path: string): unknown => {
  try {
    return Utilities.getNestedValue(item, path);
  } catch {
    return undefined;
  }
};

function displayOne(field: SdQueryField | undefined, raw: unknown, context: QueryChipTextContext): string {
  const t = context.t as (key: string, params?: Record<string, string | number>) => string;
  if (!field) return String(raw);
  if (field.type === 'boolean')
    return raw
      ? (field.trueLabel ?? t('core.component.query-bar.boolean.true'))
      : (field.falseLabel ?? t('core.component.query-bar.boolean.false'));
  if (field.type === 'date' || field.type === 'datetime')
    return context.toFormat(raw, field.type === 'date' ? DATE_FORMAT : DATETIME_FORMAT) || String(raw);
  if (field.type === 'values' || field.type === 'lazy-values') {
    const { valueField, displayField } = field.option;
    const items = field.type === 'values' && Array.isArray(field.option.items) ? field.option.items : [];
    const match = items.find((item) => read(item, valueField) === raw);
    if (match) return String(read(match, displayField));
    return context.labels?.get(raw) ?? String(raw);
  }
  return String(raw);
}

function rangeText(
  field: SdQueryField | undefined,
  range: { from?: unknown; to?: unknown },
  context: QueryChipTextContext,
) {
  const t = context.t as (key: string, params?: Record<string, string | number>) => string;
  const hasFrom = hasValue(range.from);
  const hasTo = hasValue(range.to);
  if (field?.type === 'date' && hasFrom && hasTo) {
    const year = context.toFormat(range.from, 'yyyy');
    if (year && year === context.toFormat(range.to, 'yyyy'))
      return `${context.toFormat(range.from, 'dd/MM')} – ${context.toFormat(range.to, DATE_FORMAT)}`;
  }
  const from = hasFrom ? displayOne(field, range.from, context) : '';
  const to = hasTo ? displayOne(field, range.to, context) : '';
  if (hasFrom && hasTo) return `${from} – ${to}`;
  if (hasFrom) return t('core.component.query-bar.range.from', { value: from });
  if (hasTo) return t('core.component.query-bar.range.to', { value: to });
  return '';
}

/** How many values a chip has besides the first one. */
export function queryChipExtraCount(filter: Filter) {
  if (SD_QUERY_NO_DATA_OPERATORS.includes(filter.operator as Operator)) return 0;
  const { data } = filter as { data?: unknown };
  return Array.isArray(data) && data.length > 1 ? data.length - 1 : 0;
}

/** Value text of a chip: `A +2` for several values, `01/10 – 31/10/2026` for a range in one year. */
export function queryChipValueText(
  filter: Filter,
  field: SdQueryField | undefined,
  context: QueryChipTextContext,
): string {
  if (SD_QUERY_NO_DATA_OPERATORS.includes(filter.operator as Operator)) return '';
  const data = (filter as { data?: unknown }).data;
  if (data === null || data === undefined) return '';
  if (filter.operator === 'BETWEEN' && typeof data === 'object' && !Array.isArray(data))
    return rangeText(field, data as { from?: unknown; to?: unknown }, context);
  if (Array.isArray(data)) {
    if (!data.length) return '';
    const head = displayOne(field, data[0], context);
    return data.length > 1 && !context.separateCount ? `${head} +${data.length - 1}` : head;
  }
  return displayOne(field, data, context);
}

const stringify = (value: unknown) => {
  try {
    return Utilities.canonicalStringify(value);
  } catch {
    return String(value);
  }
};

/**
 * Labels of `values` / `lazy-values` chip values that are not in memory: a loader of `values`, `views` or a
 * `VALUE` search of `lazy-values`. Each lookup runs once.
 */
export function useQueryChipLabels(fields: readonly SdQueryField[], filters: readonly Filter[]) {
  const [labels, setLabels] = useState<ReadonlyMap<string, ReadonlyMap<unknown, string>>>(new Map());
  const requests = useRef(new Set<string>());
  const known = useRef(labels);
  useEffect(() => {
    known.current = labels;
  }, [labels]);
  useEffect(() => {
    let active = true;
    const byKey = new Map(fields.map((field) => [String(field.key), field]));
    function load(field: SdQueryField, run: () => unknown) {
      if (field.type !== 'values' && field.type !== 'lazy-values') return;
      const { valueField, displayField } = field.option;
      let result: unknown;
      try {
        result = run();
      } catch {
        return;
      }
      Promise.resolve(result)
        .then((list) => {
          if (!active || !Array.isArray(list) || !list.length) return;
          setLabels((current) => {
            const next = new Map(current);
            const own = new Map(next.get(String(field.key)) ?? []);
            for (const item of list) {
              const value = read(item, valueField);
              if (value !== undefined) own.set(value, String(read(item, displayField)));
            }
            next.set(String(field.key), own);
            return next;
          });
        })
        .catch(() => undefined);
    }
    for (const filter of filters) {
      if (!('field' in filter) || SD_QUERY_NO_DATA_OPERATORS.includes(filter.operator as Operator)) continue;
      const field = byKey.get(String(filter.field));
      if (field?.type !== 'values' && field?.type !== 'lazy-values') continue;
      const data = (filter as { data?: unknown }).data;
      const values = Array.isArray(data) ? data : hasValue(data) ? [data] : [];
      if (!values.length) continue;
      const key = String(field.key);
      if (field.type === 'values') {
        const items = field.option.items;
        if (typeof items !== 'function' || requests.current.has(key)) continue;
        requests.current.add(key);
        load(field, () => items());
        continue;
      }
      const own = known.current.get(key);
      if (values.every((value) => own?.has(value))) continue;
      const request = `${key}|${stringify(data)}`;
      if (requests.current.has(request)) continue;
      requests.current.add(request);
      const option = field.option;
      load(field, () =>
        option.views ? option.views(values) : option.search({ type: 'VALUE', value: data } as never),
      );
    }
    return () => {
      active = false;
    };
  }, [fields, filters]);
  return labels;
}
