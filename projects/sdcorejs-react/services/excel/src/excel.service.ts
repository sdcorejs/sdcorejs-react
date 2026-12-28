// Adapted from SDCoreJS Angular v19 at 4aa403a1, MIT. See package LICENSE.
import type { CellValue, Style, Workbook, Worksheet } from 'exceljs';
import { FilePickerCancelledError } from '@sdcorejs/utils/errors';
import { BrowserUtilities, DateUtilities } from '@sdcorejs/utils/fns';
import { VI_MESSAGES, type SdI18n } from '../../../i18n/index.js';
import type {
  SdExcelExportOption,
  SdExcelResult,
  SdExcelSheet,
  SdExcelTemplate,
  SdExcelTemplateColumn,
} from './excel.model.js';

const xlsx = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const thin = { style: 'thin' } as const;
const solid = (argb: string): Style['fill'] => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const header = (color: string, fill: string, font: Partial<Style['font']>): Partial<Style> => ({
  border: { bottom: thin, left: thin, right: thin },
  alignment: { vertical: 'middle', horizontal: 'center', wrapText: true },
  font: { size: 11, color: { argb: color }, ...font },
  fill: solid(fill),
});
const fieldStyle = header('000000', 'FAFAFA', { bold: true });
const titleStyle = (color = 'FFFFFF', fill = '143180') => header(color, fill, { bold: true });
const requiredStyle = header('FFFFFF', 'FF1744', { italic: true });
const descriptionStyle: Partial<Style> = {
  ...header('000000', 'CFD8DC', { italic: true, size: 9 }),
  alignment: { wrapText: true },
};
const cellStyle: Partial<Style> = { alignment: { vertical: 'middle', wrapText: true } };
/**
 * ExcelJS gives a date its format only with a style object that no other cell has used. With a shared
 * one the date shows as a number.
 */
const styleOf = (value: unknown, numFmt?: string): Partial<Style> =>
  numFmt || value instanceof Date ? { ...cellStyle, ...(numFmt && { numFmt }) } : cellStyle;

/** Text that starts like a formula would run when the file is opened. A quote keeps it as text. */
function textual<T>(value: T): T | string {
  return typeof value === 'string' && /^[=+\-@\t\r\n]/.test(value) ? `'${value}` : value;
}

async function createWorkbook(): Promise<Workbook> {
  let excel;
  try {
    excel = await import('exceljs');
  } catch (cause) {
    throw new Error(
      'SdExcelService needs the package exceljs. See https://github.com/sdcorejs/sdcorejs-react/blob/main/projects/sdcorejs-react/services/excel/sd-excel.md',
      { cause },
    );
  }
  // Bundlers place the exports of a CommonJS module differently.
  const { Workbook: Book } = excel.Workbook ? excel : excel.default;
  return new Book();
}

function check(columns: readonly SdExcelTemplateColumn[]) {
  if (!Array.isArray(columns)) throw new Error('Excel template columns must be an array');
  columns.forEach(({ field, title }, index) => {
    if (!field) throw new Error(`Column ${index + 1}: Field is required`);
    if (!title) throw new Error(`Column ${index + 1}: Title is required`);
  });
}

type Styles = (column: SdExcelTemplateColumn) => { field: Partial<Style>; title: Partial<Style> };

/** Write fields, titles and descriptions. Returns the first free row. */
function writeHeader(sheet: Worksheet, columns: readonly SdExcelTemplateColumn[], styles: Styles) {
  const described = columns.some(({ description }) => description);
  columns.forEach((column, index) => {
    const at = index + 1;
    const write = (row: number, value: string, style: Partial<Style>) =>
      Object.assign(sheet.getCell(row, at), { value: textual(value), style });
    const pixels = column.width?.endsWith('px') ? parseFloat(column.width) : 120;
    // Excel measures a column in characters of about seven pixels.
    sheet.getColumn(at).width = pixels / 7 || 20;
    const { field, title } = styles(column);
    write(1, column.field, field);
    write(2, column.title, title);
    if (described) write(3, column.description ?? '', descriptionStyle);
  });
  return described ? 4 : 3;
}

function writeSheets(workbook: Workbook, sheets: readonly SdExcelSheet[] = []) {
  for (const { name, headers, items } of sheets) {
    if (!name || !Array.isArray(headers) || !Array.isArray(items)) continue;
    const sheet = workbook.addWorksheet(name);
    headers.forEach(({ value, display }, index) => {
      const at = index + 1;
      sheet.getColumn(at).width = 30;
      Object.assign(sheet.getCell(1, at), { value: textual(value), style: titleStyle() });
      Object.assign(sheet.getCell(2, at), { value: textual(display || value), style: titleStyle() });
      items.forEach((item, row) => {
        Object.assign(sheet.getCell(3 + row, at), {
          value: textual(item[value]),
          style: styleOf(item[value]),
        });
      });
    });
  }
}

async function save(workbook: Workbook, fileName?: string) {
  const content = await workbook.xlsx.writeBuffer();
  BrowserUtilities.downloadBlob(new Blob([content], { type: xlsx }), fileName);
}

/** The plain value of a cell with formatted text, a link or a formula. */
function read(value: CellValue | undefined): unknown {
  if (typeof value !== 'object' || value === null) return value;
  if ('richText' in value) return value.richText.map(({ text }) => text).join('');
  if ('text' in value) return value.text;
  if ('result' in value) return value.result;
  return value;
}

function normalize(value: unknown) {
  const text = typeof value === 'string' ? value.trim() : value;
  if (text === 'SET_EMPTY') return '';
  return text === '' || text === 'SET_NULL' ? null : (text ?? null);
}

/** Create Excel and CSV files in the browser, and read Excel files. Needs the package `exceljs`. */
export class SdExcelService {
  readonly #t: SdI18n['t'];

  /** Pass a translator for other languages than Vietnamese. */
  constructor(t: SdI18n['t'] = (key) => VI_MESSAGES[key]) {
    this.#t = t;
  }

  /** Save an empty file for the user to fill in. Further sheets can list the accepted values. */
  generateTemplate = async ({ fileName, columns, sheets }: SdExcelTemplate): Promise<void> => {
    check(columns);
    const workbook = await createWorkbook();
    writeHeader(workbook.addWorksheet('template'), columns, ({ required, fontColor, fill }) => ({
      field: required ? requiredStyle : fieldStyle,
      title: titleStyle(fontColor || undefined, fill || undefined),
    }));
    writeSheets(workbook, sheets);
    await save(workbook, fileName);
  };

  /** Save rows as an Excel file. Resolves when the browser starts the download. */
  export = async <T extends object>(option: SdExcelExportOption<T>): Promise<void> => {
    const { columns, items, fileName, sheets } = option;
    check(columns);
    const workbook = await createWorkbook();
    const sheet = workbook.addWorksheet('data');
    const first = writeHeader(sheet, columns, ({ required }) => ({
      field: fieldStyle,
      title: required ? requiredStyle : titleStyle(),
    }));
    items.forEach((item, row) => {
      columns.forEach(({ field, numFmt }, index) => {
        const value = (item as Record<string, unknown>)[field];
        const format =
          typeof value === 'number' || value instanceof Date
            ? numFmt || (Number.isInteger(value) ? '0' : undefined)
            : undefined;
        Object.assign(sheet.getCell(first + row, index + 1), {
          value: textual(value),
          // Assigning a style replaces all of it, so the format belongs to the same object.
          style: styleOf(value, format),
        });
      });
    });
    writeSheets(workbook, sheets);
    await save(workbook, fileName);
  };

  /** Save rows as CSV for Excel. The file name ends with the current time. */
  exportCSV = async <T extends object>(option: SdExcelExportOption<T>): Promise<void> => {
    const { columns, items, fileName } = option;
    const quote = (value: unknown) => {
      const text = String(textual(value) ?? '');
      return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
    };
    const lines = [
      columns.map(({ title }) => title),
      ...items.map((item) => columns.map(({ field }) => (item as Record<string, unknown>)[field])),
    ];
    const time = DateUtilities.toFormat(new Date(), 'yyyy-MM-dd-HH-mm-ss');
    BrowserUtilities.downloadBlob(
      // Excel reads the file as UTF-8 only with the mark at its start.
      new Blob(['﻿' + lines.map((line) => line.map(quote).join(',')).join('\r\n')], {
        type: 'text/csv;charset=utf-8;',
      }),
      `${fileName || 'CSV'}_${time}.csv`,
    );
  };

  /** Let the user pick an Excel file of at most 10 MB and read it. */
  upload = async (): Promise<SdExcelResult> => {
    try {
      return await this.parse(await BrowserUtilities.upload({ extensions: ['xlsx'], maxSizeInMb: 10 }));
    } catch (error) {
      if (error instanceof FilePickerCancelledError) return { items: [], file: null };
      throw error;
    }
  };

  /**
   * Read the first sheet. The first row gives the keys and every later row is an item, so the titles of
   * a template are items as well. Text is trimmed. An empty cell and `SET_NULL` are null, `SET_EMPTY` is
   * empty text.
   */
  parse = async (file: File): Promise<SdExcelResult> => {
    const content = await file.arrayBuffer();
    if (!content.byteLength) throw new Error(this.#t('core.excel.cannot-read-file'));
    const workbook = await createWorkbook();
    await workbook.xlsx.load(content);
    const sheet = workbook.worksheets[0];
    if (!sheet) throw new Error(this.#t('core.excel.no-sheet'));
    const keys = new Map<number, string>();
    sheet.getRow(1).eachCell((cell, column) => {
      const key = read(cell.value);
      if (key) keys.set(column, String(key).trim());
    });
    const items: Record<string, unknown>[] = [];
    sheet.eachRow((row, index) => {
      if (index === 1 || !row.hasValues || !keys.size) return;
      items.push(
        Object.fromEntries(
          [...keys].map(([column, key]) => [key, normalize(read(row.getCell(column).value))]),
        ),
      );
    });
    return { items, file };
  };
}
