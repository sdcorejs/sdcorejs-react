import type { SdExcelSheet } from '../../../services/excel/index.js';
import type { SdTableFilterRequest } from './table.types.js';

/** A column that is only in the file. */
export interface SdTableExportColumn<T = unknown> {
  field: string;
  title: string;
  /** A line below the title in an Excel file. */
  description?: string;
  width?: string;
  /** The value of the cell. Defaults to the field of the row. */
  transform?: (value: unknown, rowData: T) => unknown;
  export?: { disabled?: boolean };
}
type Sheet = Omit<SdExcelSheet, 'items'> & { items: SdExcelSheet['items'] | SheetLoader };
type SheetLoader = () => SdExcelSheet['items'] | Promise<SdExcelSheet['items']>;

/**
 * The table writes the file: the columns on screen in their order, and every row that passes the filter. Needs the
 * package `exceljs` for Excel.
 */
export interface SdTableOptionExportDefault<T = unknown> {
  type?: 'default';
  /** Which files the button offers. Without it there is no button; the methods of the ref still work. */
  visible?: 'ALL' | 'EXCEL' | 'CSV';
  fileName?: string;
  /** The most rows of one file. With more, the table shows a warning and writes nothing. */
  max?: number;
  /** Rows of one read. Defaults to 1000. */
  maxItemsPerRequest?: number;
  /** Reads that run at the same time. Defaults to 1. */
  batch?: number;
  /** Reads the rows for the file, instead of `items` of the table. */
  items?: (
    filterRequest: SdTableFilterRequest<T>,
  ) => T[] | Promise<T[] | { items: T[]; total: number } | { items: T[]; hasMore: boolean }>;
  /** Changes the rows of each batch before they are written. */
  mapping?: (items: T[]) => T[] | Promise<T[]>;
  /** Further columns after the ones of the table. */
  columns?: SdTableExportColumn<T>[];
  /** Further sheets of an Excel file. */
  sheets?: Sheet[];
}
/** The application writes the file, for example on its server. */
export interface SdTableOptionExportCustom<T = unknown> {
  type: 'custom';
  /** The button waits for a promise. */
  onExport: (filterRequest: SdTableFilterRequest<T>) => void | Promise<void>;
}
export type SdTableOptionExport<T = unknown> = SdTableOptionExportDefault<T> | SdTableOptionExportCustom<T>;
