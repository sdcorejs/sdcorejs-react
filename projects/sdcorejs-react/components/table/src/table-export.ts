// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/services/table-export), MIT.
import type { SdExcelColumn } from '../../../services/excel/index.js';
import { cellNumber, cellText, type CellLabels } from './table-adapter.js';
import { isTrue } from './table-cell-content.js';
import { booleanText, fieldValue } from './table-data.js';
import type { SdTableExportColumn, SdTableOptionExport } from './table-export.types.js';
import { columnLabel } from './table-layout.js';
import type { SdTableColumnNormal, SdTableOption } from './table.types.js';

export type ExportKind = 'excel' | 'csv';
type ToFormat = (value: unknown, format: string) => string;

/** One sheet holds 1,048,576 rows with the header. The limit also stops a source that never ends. */
export const SHEET_ROWS = 1_048_575;

/** `export.max`, when it is a limit. */
export function exportLimit<T>(option?: SdTableOptionExport<T>) {
  const max = option && option.type !== 'custom' ? option.max : undefined;
  return typeof max === 'number' && Number.isFinite(max) && max > 0 ? max : undefined;
}

type Chunk<T> = T[] | { items: T[]; total: number } | { items: T[]; hasMore: boolean };
/**
 * Reads the rows of an export page by page. Without a `total` it reads until the source ends: no more rows, or a page
 * with another number of rows than asked for. `exceeded` is the number of rows when there are more than `limit`.
 */
export async function readExport<T, R>({
  total,
  limit,
  pageSize,
  batch,
  read,
  write,
  progress,
}: {
  total?: number;
  limit?: number;
  pageSize: number;
  batch: number;
  read: (pageNumber: number, pageSize: number) => Chunk<T> | Promise<Chunk<T>>;
  /** Turns the rows of one batch into rows of the file. */
  write: (items: T[]) => Promise<R[]>;
  progress: (percent: number) => void;
}): Promise<{ rows: R[]; read: number; total?: number; exceeded?: number }> {
  const rows: R[] = [];
  const cap = limit ?? (total === undefined ? SHEET_ROWS : undefined);
  let known = total;
  let count = 0;
  let page = 0;
  let ended = false;
  while (known === undefined ? !ended : page * pageSize < known) {
    const reads = known === undefined ? batch : Math.min(batch, Math.ceil(known / pageSize) - page);
    const first = page;
    const chunks = await Promise.all(
      Array.from({ length: reads }, async (_, index) => read(first + index, pageSize)),
    );
    page += reads;
    const items: T[][] = [];
    for (const chunk of chunks) {
      // Pages of one batch are read together. After the last one only empty pages or newer rows can follow.
      if (ended) break;
      const part = Array.isArray(chunk) ? chunk : chunk.items;
      items.push(part);
      count += part.length;
      if (known === undefined)
        ended = !part.length || ('hasMore' in chunk ? !chunk.hasMore : part.length !== pageSize);
      else if ('total' in chunk) known = chunk.total;
    }
    const most = Math.max(known ?? 0, count);
    if (cap !== undefined && most > cap) return { rows: [], read: count, total: known, exceeded: most };
    for (const row of await write(items.flat())) rows.push(row);
    if (known) progress(Math.min(100, Math.round((page * pageSize * 100) / known)));
  }
  return { rows, read: count, total: known };
}

/** The columns of the file: the ones on screen in their order, then the ones of the option. */
export function exportColumns<T>(
  option: SdTableOption<T>,
  shown: readonly SdTableColumnNormal<T>[],
  picked?: readonly { field: string }[],
) {
  const off = new Set(
    option.columns.flatMap((column) =>
      column.type === 'children' && column.export?.disabled ? column.children.map(({ field }) => field) : [],
    ) as string[],
  );
  const own = shown.filter((column) => !column.export?.disabled && !off.has(column.field));
  const further =
    option.export?.type !== 'custom'
      ? option.export?.columns?.filter((column) => !column.export?.disabled)
      : [];
  const wanted = picked?.length ? new Set(picked.map(({ field }) => field)) : undefined;
  return {
    own: own.filter(({ field }) => wanted?.has(field) ?? true),
    further: (further ?? []).filter(({ field }) => wanted?.has(field) ?? true),
  };
}

const formats = { date: 'yyyy/MM/dd', datetime: 'yyyy/MM/dd HH:mm:ss', time: 'HH:mm:ss' };
const excelFormats = { date: 'dd/mm/yyyy', datetime: 'dd/mm/yyyy hh:mm:ss', time: 'hh:mm:ss' };
const day = 86_400_000;
type DateType = keyof typeof formats;
const dateType = (type: string): DateType | undefined => (type in formats ? (type as DateType) : undefined);

/**
 * The number Excel stores for a date, a time or both. It comes from the text the table shows, so the time zone of the
 * reader does not move it.
 */
export function excelDate(value: unknown, type: DateType, toFormat: ToFormat): number | string {
  const text = toFormat(value, type === 'time' ? formats.time : formats.datetime);
  if (!text) return '';
  const [calendar = '', clock = ''] = type === 'time' ? ['', text] : text.split(' ');
  const [hour = 0, minute = 0, second = 0] = clock.split(':').map(Number);
  const time = (hour * 3600 + minute * 60 + second) / 86_400;
  if (type === 'time') return time;
  const [year = 0, month = 1, date = 1] = calendar.split('/').map(Number);
  // Excel counts from 1900.
  if (year < 1900 || year > 9999)
    return toFormat(value, type === 'date' ? 'dd/MM/yyyy' : 'dd/MM/yyyy HH:mm:ss');
  const days = (Date.UTC(year, month - 1, date) - Date.UTC(1899, 11, 31)) / day;
  // Excel has a 29 February 1900, which never was.
  const serial = days + (days >= 60 ? 1 : 0);
  return type === 'date' ? serial : serial + time;
}

/** The value of a column in the file. A failed `transform` leaves the plain value, as on screen. */
async function exportValue<T>(
  item: T,
  column: SdTableColumnNormal<T>,
  kind: ExportKind,
  context: { toFormat: ToFormat; labels?: CellLabels },
): Promise<unknown> {
  const value = fieldValue(item, column.field);
  if (column.transform) {
    try {
      return (await column.transform(value, item, { isExport: true })) ?? '';
    } catch {
      /* The plain value follows. */
    }
  }
  if (value === undefined || value === null || value === '') return '';
  const date = dateType(column.type);
  if (date)
    return kind === 'csv' ? context.toFormat(value, formats[date]) : excelDate(value, date, context.toFormat);
  if (column.type === 'boolean') return booleanText(column, isTrue(value));
  if (column.type === 'values' || column.type === 'lazy-values')
    return cellText({ key: '', item, display: new Map() }, column, value, cellNumber('en'), context);
  return value;
}

/** Turns rows of data into rows of the file. */
export async function exportRows<T>(
  items: readonly T[],
  columns: { own: readonly SdTableColumnNormal<T>[]; further: readonly SdTableExportColumn<T>[] },
  kind: ExportKind,
  context: { toFormat: ToFormat; labels?: CellLabels },
): Promise<Record<string, unknown>[]> {
  return Promise.all(
    items.map(async (item) => {
      const row: Record<string, unknown> = {};
      for (const column of columns.own) row[column.field] = await exportValue(item, column, kind, context);
      for (const { field, transform } of columns.further) {
        const value = fieldValue(item, field);
        row[field] = (transform ? await transform(value, item) : value) ?? '';
      }
      return row;
    }),
  );
}

/** The header of the file. */
export const excelColumns = <T>({
  own,
  further,
}: {
  own: readonly SdTableColumnNormal<T>[];
  further: readonly SdTableExportColumn<T>[];
}): SdExcelColumn[] => [
  ...own.map((column) => {
    const date = column.transform ? undefined : dateType(column.type);
    return {
      field: column.field,
      title: columnLabel(column) || column.field,
      description: column.export?.description,
      width: column.width,
      ...(date && { numFmt: excelFormats[date] }),
    };
  }),
  ...further.map(({ field, title, description, width }) => ({ field, title, description, width })),
];
