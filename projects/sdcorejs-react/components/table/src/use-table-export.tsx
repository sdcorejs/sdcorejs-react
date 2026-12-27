// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/table.component.ts, export), MIT.
import { useRef, useState } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { useSdExcel } from '../../../services/excel/index.js';
import { useOptionalSdServices } from '../../../services/provider.js';
import { SdButton, SdButtonItem } from '../../button/index.js';
import { GlyphDownload } from '../../icon/src/lucide.js';
import { isSearchValueComplete, SdConvertToPagingReq } from './filter/filter-request.js';
import type { CellLabels } from './table-adapter.js';
import { localPage, serverPage, type TableRow } from './table-data.js';
import {
  excelColumns,
  exportColumns,
  exportLimit,
  exportRows,
  readExport,
  type ExportKind,
} from './table-export.js';
import { allRows } from './table-lines.js';
import type { SdTableColumnNormal, SdTableFilterRequest, SdTableOption } from './table.types.js';
import { readLabels } from './use-cell-labels.js';

export interface TableExportArgs<T> {
  option: SdTableOption<T>;
  /** The columns on screen. */
  shown: readonly SdTableColumnNormal<T>[];
  /** The rows of a local table. */
  rows?: readonly TableRow<T>[];
  /** Rows that pass the filter. Undefined when the server does not tell. */
  total?: number;
  /** A copy of the applied filter. */
  copy: () => SdTableFilterRequest<T>;
  labels?: CellLabels;
}
export type ExportTool = ExportKind | 'custom';
/** What runs, and how far it is. */
export interface ExportState {
  tool: ExportTool;
  percent?: number;
}

/** Writes the rows of the table to a file. One export at a time. */
export function useTableExport<T extends object>(args: TableExportArgs<T>) {
  const { t } = useSdI18n();
  const dateTime = useSdDateTime();
  const excel = useSdExcel();
  const notify = useOptionalSdServices()?.notify;
  const [state, setState] = useState<ExportState>();
  const running = useRef(false);
  const { option } = args;
  const own = option.export;

  async function guard(tool: ExportTool, run: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setState({ tool });
    try {
      await run();
    } finally {
      running.current = false;
      setState(undefined);
    }
  }
  async function write(kind: ExportKind, picked?: readonly { field: string }[]) {
    if (own?.type === 'custom') return;
    const { shown, rows, copy, labels } = args;
    const request = copy();
    const search = option.filter?.disabled ? undefined : option.filter?.search;
    // The first page tells the total, when the table does not know it yet.
    const known =
      args.total ?? (option.type === 'server' && option.paginate?.total === 'unknown' ? undefined : 1);
    // A required field is empty, so the table has no rows either.
    const total = isSearchValueComplete(search, request.search) ? known : 0;
    const limit = exportLimit(own);
    const refuse = (count: number) =>
      notify?.warning(t('core.component.table.export-max-exceeded', { max: limit!, total: count }));
    if (limit !== undefined && total !== undefined && total > limit) {
      refuse(total);
      return;
    }
    const columns = exportColumns(option, shown, picked);
    const toFormat = (value: unknown, format: string) => dateTime.toFormat(value as Date, format);
    let texts = labels;
    const result = await readExport<T, Record<string, unknown>>({
      total,
      limit,
      pageSize: own?.maxItemsPerRequest || 1000,
      batch: Math.max(1, Math.floor(own?.batch || 1)),
      async read(pageNumber, pageSize) {
        const page = { ...request, pageNumber, pageSize, isExported: true };
        if (own?.items) return own.items(page);
        if (option.type === 'server') {
          const response = await option.items(
            page,
            SdConvertToPagingReq(page, { columns: option.columns, search, dateTime }),
          );
          const { items, total: count, hasMore } = serverPage(response, page, total === undefined);
          return count === undefined ? { items, hasMore } : { items, total: count };
        }
        // Rows below a tree row are rows of the file like the others.
        const all = option.tree ? allRows(rows ?? [], (row) => row.children ?? []) : (rows ?? []);
        const found = localPage([...all], { ...option, tree: undefined }, page, dateTime);
        return { items: found.rows.map((row) => row.item), total: found.total! };
      },
      async write(items) {
        const mapped = own?.mapping ? await own.mapping(items) : items;
        texts = await readLabels(columns.own, mapped, texts);
        return exportRows(mapped, columns, kind, { toFormat, labels: texts });
      },
      progress: (percent) => setState({ tool: kind, percent }),
    });
    if (result.exceeded !== undefined) {
      refuse(result.exceeded);
      return;
    }
    if (result.total !== undefined && result.read < result.total)
      console.warn(
        `[SdTable] The export has ${result.read} of ${result.total} rows. The server sends fewer rows than export.maxItemsPerRequest asks for.`,
      );
    const file = { columns: excelColumns(columns), items: result.rows, fileName: own?.fileName };
    if (kind === 'csv') return excel.exportCSV(file);
    const sheets = await Promise.all(
      (own?.sheets ?? []).map(async (sheet) => ({
        ...sheet,
        items: typeof sheet.items === 'function' ? await sheet.items() : sheet.items,
      })),
    );
    return excel.export({ ...file, sheets });
  }
  const exportFile = (kind: ExportKind, picked?: readonly { field: string }[]) =>
    guard(kind, () => write(kind, picked));
  const exportCustom = () =>
    guard('custom', async () => {
      if (own?.type === 'custom') await own.onExport(args.copy());
    });
  function fail(error: unknown) {
    console.error(error);
    notify?.warning(t('core.component.table.error-occurred'));
  }
  /** From a button: the user hears about a failure. */
  const start = (tool: ExportTool): Promise<void> =>
    (tool === 'custom' ? exportCustom() : exportFile(tool)).catch(fail);
  const tools: ExportTool[] =
    own?.type === 'custom'
      ? ['custom']
      : own?.visible === 'ALL'
        ? ['excel', 'csv']
        : own?.visible === 'EXCEL'
          ? ['excel']
          : own?.visible === 'CSV'
            ? ['csv']
            : [];
  return {
    state,
    tools,
    start,
    fail,
    exportFile,
    exportCustom,
    /** "Exporting...40%", or without a number while the table cannot know. */
    progress:
      state &&
      (state.percent === undefined
        ? t('core.component.table.mobile.exporting')
        : t('core.component.table.exporting', { percent: state.percent })),
  };
}
export type TableExport = ReturnType<typeof useTableExport>;

/** The export button below the table, with a menu when there are two files to choose from. */
export function ExportButton({ files, autoId }: { files: TableExport; autoId: string }) {
  const { t } = useSdI18n();
  const { state, tools, start, progress } = files;
  if (!tools.length) return null;
  const several = tools.length > 1;
  const id = (tool: ExportTool) => autoId && autoId + '-export' + (tool === 'custom' ? '' : '-' + tool);
  const shared = {
    type: 'text' as const,
    size: 'sm' as const,
    title: progress ?? t('core.component.table.export'),
    prefixIcon: <GlyphDownload />,
    loading: !!state,
  };
  if (!several) return <SdButton {...shared} autoId={id(tools[0]!)} onClick={() => void start(tools[0]!)} />;
  return (
    <SdButton {...shared} autoId={autoId && autoId + '-export'}>
      {tools.map((tool) => (
        <SdButtonItem key={tool} autoId={id(tool)} onClick={() => void start(tool)}>
          {t(tool === 'csv' ? 'core.component.table.export-csv' : 'core.component.table.export-excel')}
        </SdButtonItem>
      ))}
    </SdButton>
  );
}
