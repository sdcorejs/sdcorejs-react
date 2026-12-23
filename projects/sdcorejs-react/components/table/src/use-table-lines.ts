import { useEffect, useMemo, useState } from 'react';
import type { SdDateTimeService } from '../../../services/date-time/index.js';
import { buildAggregates } from './table-aggregate.js';
import type { TablePage, TableRow } from './table-data.js';
import { allRows, groupLines, groupRows, rowLine, treeRows, type TableLine } from './table-lines.js';
import type { SdTableColumnNormal, SdTableOption } from './table.types.js';
import { useTableTree } from './use-table-tree.js';

const none: never[] = [];

/** From the rows of a page to what the table draws: tree rows, row groups, subtotals and the total. */
export function useTableLines<T extends object>({
  option,
  page,
  view,
  source,
  offset,
  columns,
  dateTime,
  prepare,
}: {
  option: SdTableOption<T>;
  page?: TablePage<T>;
  view: unknown;
  source: unknown;
  /** Rows on the pages before. */
  offset: number;
  /** The columns on screen. */
  columns: readonly SdTableColumnNormal<T>[];
  dateTime: SdDateTimeService;
  prepare: (items: T[]) => Promise<TableRow<T>[]>;
}) {
  const { shape, toggle } = useTableTree({ option, page, view, source, prepare });
  const [folded, setFolded] = useState({ option, groups: new Map<string, boolean>() });
  const roots = page?.rows ?? none;
  const fields = option.group?.fields;
  const groups = useMemo(
    () => (shape || !fields?.length ? undefined : groupRows(roots, fields)),
    [shape, fields, roots],
  );
  /** Every row the page knows, also the ones in closed groups and below closed tree rows. */
  const rows = useMemo(() => (shape ? allRows(roots, shape.children) : [...roots]), [shape, roots]);
  const aggregates = useMemo(() => {
    if (!page) return;
    return buildAggregates({
      option,
      columns,
      roots: (option.aggregate?.scope === 'filtered' ? page.filtered : undefined) ?? page.rows,
      known: !page.unread,
      tree: shape,
      dateTime,
    });
  }, [option, columns, page, shape, dateTime]);
  const errors = aggregates?.errors;
  useEffect(() => {
    errors?.forEach((error) => console.error(error));
  }, [errors]);
  const both = !!option.tree && !!fields?.length;
  useEffect(() => {
    if (both)
      console.warn('[SdTable] option.tree and option.group do not work together. The groups are off.');
  }, [both]);

  const { collapsible, defaultCollapsed } = option.group ?? {};
  const chosen = folded.option === option ? folded.groups : undefined;
  const isOpen = (key: string) => !collapsible || (chosen?.get(key) ?? !defaultCollapsed);
  const subtotals = aggregates ?? { groups: new Map(), branches: new Map() };
  const lines: TableLine<T>[] = shape
    ? treeRows(roots, shape, subtotals.branches, offset)
    : groups
      ? groupLines(groups, isOpen, subtotals.groups, offset)
      : roots.map((row, index) => rowLine(row, String(offset + index + 1)));
  return {
    /** The rows of data, open or not. */
    rows,
    groups,
    lines,
    total: aggregates?.total,
    tree: shape && { loading: shape.loading, toggle, indent: option.tree?.indentSize ?? 20 },
    toggleGroup: (key: string) => setFolded({ option, groups: new Map(chosen).set(key, !isOpen(key)) }),
  };
}
