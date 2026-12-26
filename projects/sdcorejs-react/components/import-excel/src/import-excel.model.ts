// Adapted from SDCoreJS Angular v19 at 085d4788d (components/import-excel/src/import-excel.model.ts), MIT.
import type { SdExcelTemplateColumn } from '../../../services/excel/index.js';

/** What the server, or a check of the application, says about a row. Texts can hold simple HTML. */
export interface SdImportExcelValidation {
  /** Place of the row in the list of items, from 0. */
  idx: number;
  errorMessage?: string;
  /** Rows with a warning can still be imported. */
  warningMessage?: string;
}

/** A further sheet of the template, for example the codes a column accepts. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- sheets of different row types share one list
export interface SdImportExcelSheet<T = any> {
  name: string;
  items: T[] | (() => Promise<T[]>);
  headers: { value: Extract<keyof T, string>; display: string }[];
}

export interface SdImportExcelItem<T = Record<string, unknown>> {
  /** The row with values of the types of its columns. */
  data: T;
  meta: {
    /** Number of the row in the file. */
    excelIndex: number;
    /** The row as it is in the file. */
    origin: T;
    /** Texts per column. */
    error: Record<string, string>;
    errorMessages: string[];
    warning: Record<string, string>;
    warningMessages: string[];
  };
}

type Result<R> = R | Promise<R>;

export interface SdImportExcelOption<T extends object = Record<string, unknown>> {
  columns: SdUploadExcelColumn<T>[];
  /**
   * Saves the rows. Messages it returns are shown at their rows, and errors have to be corrected in
   * a new file.
   */
  accept: (items: T[], args: { file: File }) => Result<SdImportExcelValidation[] | void>;
  title?: string;
  /** Name of the template and of the file with the results. */
  fileName?: string;
  /** Most rows of a file. Defaults to 1000. */
  limit?: number;
  sheets?: SdImportExcelSheet[];
  /** Changes the rows before the checks. */
  transform?: (items: SdImportExcelItem<T>[]) => Result<SdImportExcelItem<T>[] | void>;
  /** Runs once for each row whose columns have no error. */
  validateItem?: (item: T, idx: number, items: T[]) => Result<Partial<SdImportExcelValidation> | void>;
  /** Runs once when no row has an error, for example to find duplicates. */
  validateItems?: (items: T[]) => Result<SdImportExcelValidation[] | void>;
}

export interface SdUploadExcelBaseColumn<T = Record<string, unknown>> extends Pick<
  SdExcelTemplateColumn,
  'fontColor' | 'fill'
> {
  field: string;
  title: string;
  required?: boolean;
  /** For example `160px`. Defaults to 300px. */
  width?: string;
  /** A line below the title in the template. */
  description?: string;
  hidden?: boolean | (() => boolean);
  /** Text of the value in the preview. It can hold simple HTML. */
  transform?: (value: unknown, rowData: T) => string | null | undefined | Promise<string | null | undefined>;
}
export interface SdUploadExcelColumnString<T = Record<string, unknown>> extends SdUploadExcelBaseColumn<T> {
  type: 'string';
  defaultValue?: string;
  /** Regular expression for the whole text. */
  pattern?: string;
  minlength?: number;
  maxlength?: number;
}
export interface SdUploadExcelColumnNumber<T = Record<string, unknown>> extends SdUploadExcelBaseColumn<T> {
  type: 'number';
  defaultValue?: number;
  min?: number;
  max?: number;
}
export interface SdUploadExcelColumnBool<T = Record<string, unknown>> extends SdUploadExcelBaseColumn<T> {
  type: 'bool';
  defaultValue?: boolean;
}
interface TimeColumn<T> extends SdUploadExcelBaseColumn<T> {
  defaultValue?: Date;
  minDate?: Date;
  maxDate?: Date;
}
export interface SdUploadExcelColumnDate<T = Record<string, unknown>> extends TimeColumn<T> {
  type: 'date';
  /** Format of dates that are text in the file. */
  format?: 'dd/MM/yyyy';
}
export interface SdUploadExcelColumnTime<T = Record<string, unknown>> extends TimeColumn<T> {
  type: 'time';
  format?: 'HH:mm' | 'HH:mm:ss';
}
export interface SdUploadExcelColumnDateTime<T = Record<string, unknown>> extends TimeColumn<T> {
  type: 'datetime';
  format?: 'dd/MM/yyyy HH:mm' | 'dd/MM/yyyy';
}
export interface SdUploadExcelColumnValues<T = Record<string, unknown>> extends SdUploadExcelBaseColumn<T> {
  type: 'values' | 'radio';
  defaultValue?: string | number;
  values: (string | number)[];
  /** Refuses other values. */
  checkValueInArray?: boolean;
}
export interface SdUploadExcelColumnStringArray<
  T = Record<string, unknown>,
> extends SdUploadExcelBaseColumn<T> {
  type: 'array';
  /** Stands between the entries, for example `;`. */
  divideString: string;
  /** Word after the number of entries in the preview. */
  unitString: string;
  defaultValue?: string;
  /** Fewest and most entries. */
  minlength?: number;
  maxlength?: number;
}
export type SdUploadExcelColumn<T = Record<string, unknown>> =
  | SdUploadExcelColumnString<T>
  | SdUploadExcelColumnNumber<T>
  | SdUploadExcelColumnBool<T>
  | SdUploadExcelColumnDate<T>
  | SdUploadExcelColumnTime<T>
  | SdUploadExcelColumnDateTime<T>
  | SdUploadExcelColumnValues<T>
  | SdUploadExcelColumnStringArray<T>;
