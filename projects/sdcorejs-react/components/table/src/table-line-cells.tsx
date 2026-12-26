// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/table.component.html), MIT.
import type { CSSProperties, ReactNode } from 'react';
import { Button, Table, type TableColumnGroupType, type TableColumnType } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import { GlyphChevronDown, GlyphChevronRight, GlyphLoading } from '../../icon/src/lucide.js';
import type { AggregateCell, AggregateCells } from './table-aggregate.js';
import type { SdTableAggregateResult } from './table-aggregate.types.js';
import { columnLabel } from './table-layout.js';
import type { GroupLine, RowLine, TableLine } from './table-lines.js';
import { SkeletonCell } from './table-loading.js';
import type { SdTableColumnNormal, SdTableGroupDefContext, SdTableOption } from './table.types.js';

/** A column that draws rows of data only. */
export type RowColumn<T> = TableColumnType<RowLine<T>>;
export type RowColumnGroup<T> = TableColumnGroupType<RowLine<T>>;
type Column<T> = TableColumnType<TableLine<T>>;
type ColumnGroup<T> = TableColumnGroupType<TableLine<T>>;

const fieldOf = (key: unknown) => (typeof key === 'string' && key.startsWith('field:') ? key.slice(6) : '');

/** The same columns for every kind of line: a group heading takes the whole width, a subtotal fills its columns. */
export function lineColumns<T>(
  columns: readonly (RowColumn<T> | RowColumnGroup<T>)[],
  heading: (line: GroupLine<T>) => ReactNode,
  format: AggregateFormat<T>,
  /** The columns with data on screen. */
  shown: readonly SdTableColumnNormal<T>[],
): (Column<T> | ColumnGroup<T>)[] {
  const count = columns.reduce((sum, column) => sum + ('children' in column ? column.children.length : 1), 0);
  let first = true;
  const leaf = (column: RowColumn<T>): Column<T> => {
    const { render, onCell, ...rest } = column;
    const lead = first;
    first = false;
    const field = fieldOf(column.key);
    return {
      ...(rest as Column<T>),
      onCell: (line, index) => {
        if (line.kind === 'group') return { colSpan: lead ? count : 0, className: 'sd-table__group-cell' };
        // The limits of a column are the same for every row.
        return onCell?.(line as RowLine<T>, index) ?? {};
      },
      render: (value, line, index) => {
        if (line.kind === 'row') return render?.(value, line, index) as ReactNode;
        if (line.kind === 'group') return lead ? heading(line) : null;
        if (line.kind === 'skeleton') {
          const position = shown.findIndex((item) => item.field === field);
          return (
            <SkeletonCell
              name={String(column.key)}
              column={shown[position]}
              row={line.index}
              position={position}
            />
          );
        }
        return <Aggregate cell={line.cells.get(field)} format={format} />;
      },
    };
  };
  return columns.map((column) =>
    'children' in column
      ? {
          ...(column as unknown as ColumnGroup<T>),
          children: column.children.map((child) => leaf(child as RowColumn<T>)),
        }
      : leaf(column),
  );
}

export type AggregateFormat<T> = (
  value: SdTableAggregateResult,
  column: SdTableColumnNormal<T>,
  counts: boolean,
) => string;
function Aggregate<T>({ cell, format }: { cell?: AggregateCell<T>; format: AggregateFormat<T> }) {
  if (!cell) return null;
  const { context, definition } = cell;
  return definition.templateRef
    ? definition.templateRef(context)
    : format(context.value, context.column, definition.calculate === 'COUNT');
}
/** The last row of the table, with the results of all its rows. */
export function TotalRow<T>({
  columns,
  cells,
  format,
}: {
  columns: readonly (RowColumn<T> | RowColumnGroup<T>)[];
  cells: AggregateCells<T>;
  format: AggregateFormat<T>;
}) {
  const { t } = useSdI18n();
  const leaves = columns.flatMap((column) =>
    'children' in column ? (column.children as RowColumn<T>[]) : [column],
  );
  return (
    <Table.Summary.Row className="sd-table__total" aria-label={t('core.component.table.mobile.summary')}>
      {leaves.map((column, index) => (
        <Table.Summary.Cell key={column.key} index={index} align={column.align}>
          <Aggregate cell={cells.get(fieldOf(column.key))} format={format} />
        </Table.Summary.Cell>
      ))}
    </Table.Summary.Row>
  );
}
/** `footer` of the columns, below the totals. */
export function FooterRow<T>({
  columns,
  shown,
  items,
}: {
  columns: readonly (RowColumn<T> | RowColumnGroup<T>)[];
  shown: readonly SdTableColumnNormal<T>[];
  items: T[];
}) {
  const leaves = columns.flatMap((column) =>
    'children' in column ? (column.children as RowColumn<T>[]) : [column],
  );
  return (
    <Table.Summary.Row className="sd-table__footer">
      {leaves.map((leaf, index) => {
        const column = shown.find((item) => item.field === fieldOf(leaf.key));
        return (
          <Table.Summary.Cell key={leaf.key} index={index} align={leaf.align}>
            {column?.footer?.({ items, column })}
          </Table.Summary.Cell>
        );
      })}
    </Table.Summary.Row>
  );
}
/** Results on a phone, each with the title of its column. */
export function AggregateBlock<T>({
  cells,
  format,
}: {
  cells: AggregateCells<T>;
  format: AggregateFormat<T>;
}) {
  return [...cells].map(([field, cell]) => (
    <span key={field}>
      <span className="sd-table__card-label">{columnLabel(cell.context.column)}</span>{' '}
      <Aggregate cell={cell} format={format} />
    </span>
  ));
}

export interface TreeControls<T> {
  loading: (line: RowLine<T>) => boolean;
  toggle: (line: RowLine<T>) => void;
  autoId?: string;
}
export function TreeToggle<T>({
  line,
  tree,
  label,
}: {
  line: RowLine<T>;
  tree: TreeControls<T>;
  label?: string;
}) {
  const { t } = useSdI18n();
  const loading = tree.loading(line);
  if (!line.branch) return null;
  return (
    <button
      type="button"
      className="sd-table__tree-toggle"
      aria-expanded={line.open}
      aria-busy={loading || undefined}
      aria-label={t('core.component.table.tree-toggle') + (label ? ': ' + label : '')}
      disabled={loading}
      data-autoid={tree.autoId && tree.autoId + '-tree-toggle-' + line.key.slice(line.key.indexOf(':') + 1)}
      onClick={() => tree.toggle(line)}
    >
      {loading ? <GlyphLoading /> : line.open ? <GlyphChevronDown /> : <GlyphChevronRight />}
    </button>
  );
}
/** The first cell of a tree row: its indent, its button and its content. */
export function TreeCell<T>({
  line,
  tree,
  label,
  children,
}: {
  line: RowLine<T>;
  tree: TreeControls<T>;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="sd-table__tree" style={{ '--sd-table-level': line.level } as CSSProperties}>
      <span className="sd-table__tree-slot">
        <TreeToggle line={line} tree={tree} label={label} />
      </span>
      <div className="sd-table__tree-content">{children}</div>
    </div>
  );
}

export function GroupHeading<T>({
  option,
  context,
  label,
  check,
  autoId,
}: {
  option: SdTableOption<T>;
  context: SdTableGroupDefContext<T>;
  /** The values of the group as text. */
  label: string;
  check?: ReactNode;
  autoId?: string;
}) {
  const { t } = useSdI18n();
  const { group } = option;
  return (
    <div className="sd-table__group-row">
      {check}
      {group?.collapsible && (
        <Button
          type="text"
          className="sd-table__expand"
          icon={context.isExpanded ? <GlyphChevronDown /> : <GlyphChevronRight />}
          aria-expanded={context.isExpanded}
          aria-label={t('core.component.table.toggle-group', { group: label })}
          data-autoid={autoId && autoId + '-group-toggle-' + context.key}
          onClick={context.toggleExpand}
        />
      )}
      {group?.templateRef ? (
        group.templateRef(context)
      ) : (
        <span>
          <strong>{label}</strong> <span className="sd-table__group-count">({context.data.length})</span>
        </span>
      )}
    </div>
  );
}
