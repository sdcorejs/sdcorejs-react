// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/services/table-aggregate.util.ts), MIT.
import { NumberUtilities } from '@sdcorejs/utils/fns';
import type { TableFilterDateTime } from './filter/filter-request.js';
import type {
  SdTableAggregateContext,
  SdTableAggregateDefinition,
  SdTableAggregateOperation,
  SdTableAggregateResult,
  SdTableAggregateTemplateContext,
} from './table-aggregate.types.js';
import { fieldValue, type TableRow } from './table-data.js';
import { groupRows } from './table-lines.js';
import type { SdTableColumnNormal, SdTableOption } from './table.types.js';

export interface AggregateCell<T> {
  context: SdTableAggregateTemplateContext<T>;
  definition: SdTableAggregateDefinition<T>;
}
/** The results of one summary row, by column field. */
export type AggregateCells<T> = ReadonlyMap<string, AggregateCell<T>>;
export interface AggregateSnapshot<T> {
  total?: AggregateCells<T>;
  /** By group key. */
  groups: ReadonlyMap<string, AggregateCells<T>>;
  /** By the key of the parent row. */
  branches: ReadonlyMap<string, AggregateCells<T>>;
  /** What the application has to correct. */
  errors: unknown[];
}
/** How the rows of a tree hang together. */
export interface AggregateTree<T> {
  /** Every known child. */
  all: (row: TableRow<T>) => readonly TableRow<T>[];
  /** The children that pass the filter. */
  shown: (row: TableRow<T>) => readonly TableRow<T>[];
  /** The row can have children that were not read. */
  unread: (row: TableRow<T>) => boolean;
}

function hasValue(value: unknown) {
  if (value == null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.length > 0;
  if (value instanceof Date) return Number.isFinite(value.getTime());
  return true;
}
function operationsOf(type: SdTableColumnNormal['type']): SdTableAggregateOperation[] {
  if (type === 'number') return ['SUM', 'AVERAGE', 'COUNT', 'MIN', 'MAX'];
  return type === 'date' || type === 'datetime' ? ['COUNT', 'MIN', 'MAX'] : ['COUNT'];
}
/** Zone-less dates are read in the time zone of the application, as the filters do. */
function calculate<T>(
  items: readonly T[],
  context: SdTableAggregateContext<T>,
  { calculate: by }: SdTableAggregateDefinition<T>,
  dateTime?: TableFilterDateTime,
): SdTableAggregateResult {
  if (!by) return undefined;
  if (typeof by === 'function') {
    const result = by(items, context);
    if (result != null && typeof result === 'object' && !(result instanceof Date))
      throw new Error('[SdTable] An aggregate returns a text, a number, a boolean or a date, not a promise.');
    return result;
  }
  const { field, type } = context.column;
  if (!operationsOf(type).includes(by))
    throw new Error(`[SdTable] The aggregate ${by} does not work on a ${type} column.`);
  if (!context.isComplete) return undefined;
  const values = items.map((item): unknown => fieldValue(item, field));
  if (by === 'COUNT') return values.filter(hasValue).length;
  if (type === 'date' || type === 'datetime') {
    const zone = dateTime && dateTime.timeZone !== 'local' ? dateTime : undefined;
    const times = values
      .map((value) => {
        if (value instanceof Date) return value.getTime();
        if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return NaN;
        return zone ? (zone.parse(value)?.getTime() ?? NaN) : new Date(value).getTime();
      })
      .filter(Number.isFinite);
    if (!times.length) return null;
    return new Date(times.reduce((a, b) => (by === 'MIN' ? Math.min(a, b) : Math.max(a, b))));
  }
  const numbers = values
    .filter(
      (value) =>
        (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) &&
        NumberUtilities.isNumber(value) &&
        Number.isFinite(Number(value)),
    )
    .map(Number);
  if (!numbers.length) return by === 'SUM' ? 0 : null;
  if (by === 'MIN' || by === 'MAX')
    return numbers.reduce((a, b) => (by === 'MIN' ? Math.min(a, b) : Math.max(a, b)));
  const sum = numbers.reduce((a, b) => a + b, 0);
  return by === 'AVERAGE' ? sum / numbers.length : sum;
}

/** A row that hangs in two places counts once. */
function treeItems<T>(
  roots: readonly TableRow<T>[],
  tree: AggregateTree<T>,
  mode: 'roots' | 'leaves' | 'all',
  parent?: TableRow<T>,
) {
  const rows: TableRow<T>[] = [];
  const seen = new Set<string>(parent && [parent.key]);
  let complete = true;
  const walk = (row: TableRow<T>) => {
    if (seen.has(row.key)) return;
    seen.add(row.key);
    if (mode === 'roots') {
      rows.push(row);
      return;
    }
    const unread = tree.unread(row);
    if (unread) complete = false;
    // A parent whose children do not pass the filter is still no leaf.
    if (mode === 'all' || (!tree.all(row).length && !unread)) rows.push(row);
    tree.shown(row).forEach(walk);
  };
  roots.forEach(walk);
  return { rows, complete };
}

export function buildAggregates<T>({
  option,
  columns,
  roots,
  known,
  tree,
  dateTime,
}: {
  option: SdTableOption<T>;
  /** The columns on screen. */
  columns: readonly SdTableColumnNormal<T>[];
  /** The rows of the scope, without the children of a tree. */
  roots: readonly TableRow<T>[];
  /** False when the table did not read these rows. */
  known: boolean;
  tree?: AggregateTree<T>;
  dateTime?: TableFilterDateTime;
}): AggregateSnapshot<T> {
  const groups = new Map<string, AggregateCells<T>>();
  const branches = new Map<string, AggregateCells<T>>();
  const errors: unknown[] = [];
  const active = columns.filter((column) => column.aggregate !== undefined);
  if (!active.length) return { groups, branches, errors };
  const scope = option.aggregate?.scope ?? 'page';
  const remote = scope === 'filtered' && option.type === 'server';
  if (remote)
    errors.push(
      new Error('[SdTable] aggregate.scope "filtered" needs a local table. The results are empty.'),
    );
  const mode = option.aggregate?.tree?.items ?? 'leaves';

  function build(
    rows: readonly TableRow<T>[],
    complete: boolean,
    part: Pick<SdTableAggregateContext<T>, 'kind' | 'group' | 'parent'>,
  ): AggregateCells<T> {
    const items = rows.map((row) => row.item);
    return new Map(
      active.map((column): [string, AggregateCell<T>] => {
        const { aggregate } = column;
        const definition: SdTableAggregateDefinition<T> =
          typeof aggregate === 'object' ? aggregate : { calculate: aggregate };
        const context = { ...part, column, scope, isComplete: known && !remote && complete };
        try {
          const value = calculate(items, context, definition, dateTime);
          return [column.field, { definition, context: { ...context, items, value } }];
        } catch (error) {
          errors.push(error);
          const failed = { ...context, isComplete: false, items, value: undefined };
          return [column.field, { definition: {}, context: failed }];
        }
      }),
    );
  }
  const chosen = tree ? treeItems(roots, tree, mode) : { rows: roots, complete: true };
  const total = build(chosen.rows, chosen.complete, { kind: 'total' });
  if (!tree && option.aggregate?.group)
    for (const { key, values, rows } of groupRows(roots, option.group?.fields ?? []))
      groups.set(key, build(rows, true, { kind: 'group', group: { key, values } }));
  if (tree && option.aggregate?.tree?.subtotal)
    for (const parent of treeItems(roots, tree, 'all').rows) {
      const children = tree.shown(parent);
      const unread = tree.unread(parent);
      if (!children.length && !unread) continue;
      const below = treeItems(children, tree, mode, parent);
      branches.set(
        parent.key,
        build(below.rows, below.complete && !unread, { kind: 'tree', parent: parent.item }),
      );
    }
  return { total, groups, branches, errors };
}
