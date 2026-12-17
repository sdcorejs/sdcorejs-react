export interface SdExcelColumn {
  /** Key of the row, written to the first row of the sheet. */
  field: string;
  /** Text for the reader, written to the second row. */
  title: string;
  /** Written to the third row. The row exists when one column has a description. */
  description?: string;
  /** Width in pixels, for example `160px`. Defaults to 120 pixels. */
  width?: string;
  /**
   * Excel format code for numbers and `Date` values of `export`, for example `dd/mm/yyyy` or `0.00`.
   * It changes the display only. Text stays text, even when it looks like a date.
   */
  numFmt?: string;
}

export interface SdExcelTemplateColumn extends SdExcelColumn {
  /** Show the column as required. */
  required?: boolean;
  /** Text color of the title in a template, as hex without `#`. */
  fontColor?: string;
  /** Background of the title in a template, as hex without `#`. */
  fill?: string;
}

/** A further sheet, for example the accepted codes of a column. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- sheets of different row types share one list
export interface SdExcelSheet<T = any> {
  name: string;
  items: readonly T[];
  headers: readonly { value: Extract<keyof T, string>; display: string }[];
}

export interface SdExcelTemplate {
  fileName?: string;
  columns: readonly SdExcelTemplateColumn[];
  sheets?: readonly SdExcelSheet[];
}

export interface SdExcelExportOption<T extends object = Record<string, unknown>> {
  columns: readonly SdExcelTemplateColumn[];
  items: readonly T[];
  fileName?: string;
  sheets?: readonly SdExcelSheet[];
}

export interface SdExcelResult {
  /** One object per row, with the texts of the first row as keys. */
  items: Record<string, unknown>[];
  /** Null when the user closed the file picker. */
  file: File | null;
}
