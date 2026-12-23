// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/table.component.ts, onExpand), MIT.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import { useOptionalSdServices } from '../../../services/provider.js';
import { GlyphChevronDown, GlyphChevronUp } from '../../icon/src/lucide.js';
import type { TableRow } from './table-data.js';
import type { RowColumn } from './table-line-cells.js';
import type { TableLine } from './table-lines.js';
import type { SdTableOption } from './table.types.js';

type Opened<T> = ReadonlyMap<TableRow<T>, { loading: boolean; data?: unknown }>;

/** Details of one row on a phone card. */
export interface RowDetails {
  button?: {
    open: boolean;
    loading: boolean;
    disabled: boolean;
    label: string;
    autoId?: string;
    toggle: () => void;
  };
  content?: ReactNode;
}
/**
 * Details below the rows. The state belongs to a row that was read: a local row stays open while the table sorts or turns
 * the page, and a new read closes the rows.
 */
export function useTableExpand<T>(
  { expand, type }: SdTableOption<T>,
  rows: readonly TableRow<T>[],
  label: (row: TableRow<T>) => string,
  autoId: string,
) {
  const { t } = useSdI18n();
  const notify = useOptionalSdServices()?.notify;
  const [opened, setOpened] = useState<Opened<T>>(new Map());
  const latest = useRef(rows);
  useLayoutEffect(() => {
    latest.current = rows;
  }, [rows]);

  async function toggle(row: TableRow<T>) {
    const state = opened.get(row);
    if (!expand || state?.loading) return;
    const without = (current: Opened<T>) => {
      const next = new Map(current);
      next.delete(row);
      return next;
    };
    if (state) {
      setOpened(without);
      return;
    }
    const open = (data: unknown) => {
      // Rows of an earlier server page never come back.
      const page = latest.current;
      const exists = (item: TableRow<T>) => type === 'local' || page.includes(item);
      if (!exists(row)) {
        setOpened(without);
        return;
      }
      setOpened((current) => {
        const kept = [...current].filter(([other]) => exists(other));
        // One row at a time.
        return new Map(expand.multiple ? kept : kept.filter(([, { loading }]) => loading)).set(row, {
          loading: false,
          data,
        });
      });
    };
    try {
      const data = expand.onExpand?.(row.item);
      if (data && typeof (data as PromiseLike<unknown>).then === 'function') {
        setOpened((current) => new Map(current).set(row, { loading: true }));
        open(await data);
      } else open(data);
    } catch (error) {
      setOpened(without);
      console.error(error);
      notify?.warning(t('core.component.table.error-occurred'));
    }
  }

  if (!expand) return {};
  const shown = rows.filter((row) => expand.always || opened.get(row)?.loading === false);
  function button(row: TableRow<T>) {
    const state = opened.get(row);
    return {
      open: !!state && !state.loading,
      loading: !!state?.loading,
      disabled: !!expand?.disabled?.(row.item),
      label: t('core.component.table.mobile.expand-row', { row: label(row) }),
      autoId: autoId ? autoId + '-expand-' + row.key.slice(row.key.indexOf(':') + 1) : undefined,
      toggle: () => void toggle(row),
    };
  }
  // The template never runs without its data.
  const content = (row: TableRow<T>) =>
    shown.includes(row) ? expand.templateRef({ item: row.item, data: opened.get(row)?.data }) : null;
  const column: RowColumn<T> = {
    key: 'expand',
    width: 48,
    title: '',
    align: 'center',
    render: (_, { row }) => {
      const { open, loading, disabled, label: name, autoId: id, toggle: press } = button(row);
      return (
        <Button
          type="text"
          className="sd-table__expand"
          icon={open ? <GlyphChevronUp /> : <GlyphChevronDown />}
          loading={loading}
          disabled={disabled}
          aria-expanded={open}
          aria-label={name}
          title={name}
          data-autoid={id}
          onClick={press}
        />
      );
    },
  };
  return {
    column: expand.always ? undefined : column,
    expandable: {
      showExpandColumn: false,
      expandedRowKeys: shown.map((row) => row.key),
      expandedRowClassName: () => 'sd-table__details',
      // Ant Design keeps the row of closed details.
      expandedRowRender: (line: TableLine<T>) => (line.kind === 'row' ? content(line.row) : null),
    },
    details: (row: TableRow<T>): RowDetails => ({
      button: expand.always ? undefined : button(row),
      content: content(row),
    }),
  };
}
