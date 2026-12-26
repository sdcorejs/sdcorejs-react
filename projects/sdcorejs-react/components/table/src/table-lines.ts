// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/pipes sd-tree, sd-group, sd-aggregate-rows), MIT.
import { Utilities } from '@sdcorejs/utils/fns';
import type { AggregateCells, AggregateSnapshot } from './table-aggregate.js';
import { fieldValue, type TableRow } from './table-data.js';

/** Rows with the same values of `group.fields`. */
export interface RowGroup<T> {
  key: string;
  values: Record<string, unknown>;
  rows: TableRow<T>[];
}
/** A row of data as the table shows it. */
export interface RowLine<T> {
  kind: 'row';
  key: string;
  row: TableRow<T>;
  /** The position over all pages: `12`, or `12.3.1` below a tree row. */
  number: string;
  level: number;
  /** The row can open. */
  branch: boolean;
  open: boolean;
}
export interface GroupLine<T> {
  kind: 'group';
  key: string;
  group: RowGroup<T>;
  open: boolean;
}
export interface SubtotalLine<T> {
  kind: 'subtotal';
  key: string;
  level: number;
  cells: AggregateCells<T>;
}
/** A place for a row that is not here yet. */
export interface SkeletonLine {
  kind: 'skeleton';
  key: string;
  index: number;
}
/** What the table draws, one below the other. */
export type TableLine<T> = RowLine<T> | GroupLine<T> | SubtotalLine<T> | SkeletonLine;

export const skeletonLines = (count: number): SkeletonLine[] =>
  Array.from({ length: count }, (_, index) => ({ kind: 'skeleton', key: 'skeleton:' + index, index }));

/** Groups in the order of their first row. */
export function groupRows<T>(rows: readonly TableRow<T>[], fields: readonly string[]): RowGroup<T>[] {
  if (!fields.length) return [];
  const groups = new Map<string, RowGroup<T>>();
  for (const row of rows) {
    const values = Object.fromEntries(
      fields.map((field): [string, unknown] => [field, fieldValue(row.item, field)]),
    );
    const key = Utilities.hash(values);
    const group = groups.get(key);
    if (group) group.rows.push(row);
    else groups.set(key, { key, values, rows: [row] });
  }
  return [...groups.values()];
}

export function groupLines<T>(
  groups: readonly RowGroup<T>[],
  isOpen: (key: string) => boolean,
  subtotals: AggregateSnapshot<T>['groups'],
  offset: number,
): TableLine<T>[] {
  let position = offset;
  return groups.flatMap((group): TableLine<T>[] => {
    const { key } = group;
    const open = isOpen(key);
    const rows = group.rows.map((row) => rowLine(row, String(++position)));
    const cells = subtotals.get(key);
    return [
      { kind: 'group', key: 'group:' + key, group, open },
      ...(open ? rows : []),
      ...(open && cells ? [{ kind: 'subtotal' as const, key: 'subtotal:' + key, level: 0, cells }] : []),
    ];
  });
}
export const rowLine = <T>(row: TableRow<T>, number: string): RowLine<T> => ({
  kind: 'row',
  key: row.key,
  row,
  number,
  level: 0,
  branch: false,
  open: false,
});

export interface TreeShape<T> {
  children: (row: TableRow<T>) => readonly TableRow<T>[];
  /** The row can have children, read or not. */
  branch: (row: TableRow<T>) => boolean;
  open: (row: TableRow<T>, level: number) => boolean;
  maxDepth?: number;
}
/** Roots with the children of open rows below them. A row that hangs in two places shows once. */
export function treeRows<T>(
  roots: readonly TableRow<T>[],
  { children, branch, open, maxDepth }: TreeShape<T>,
  subtotals: AggregateSnapshot<T>['branches'],
  offset: number,
): TableLine<T>[] {
  const lines: TableLine<T>[] = [];
  const seen = new Set<string>();
  const walk = (rows: readonly TableRow<T>[], level: number, prefix: string, from: number) => {
    rows.forEach((row, index) => {
      const { key } = row;
      if (seen.has(key)) return;
      seen.add(key);
      const number = prefix + (from + index + 1);
      const own = (maxDepth === undefined || level < maxDepth) && branch(row);
      const shown = own && open(row, level) && children(row).length > 0;
      lines.push({ kind: 'row', key, row, number, level, branch: own, open: shown });
      if (!shown) return;
      walk(children(row), level + 1, number + '.', 0);
      const cells = subtotals.get(key);
      if (cells) lines.push({ kind: 'subtotal', key: 'subtotal:' + key, level: level + 1, cells });
    });
  };
  walk(roots, 0, '', offset);
  return lines;
}
/** Every row of a tree, open or not. */
export function allRows<T>(
  roots: readonly TableRow<T>[],
  children: (row: TableRow<T>) => readonly TableRow<T>[],
): TableRow<T>[] {
  const rows = new Map<string, TableRow<T>>();
  const walk = (row: TableRow<T>) => {
    if (rows.has(row.key)) return;
    rows.set(row.key, row);
    children(row).forEach(walk);
  };
  roots.forEach(walk);
  return [...rows.values()];
}
