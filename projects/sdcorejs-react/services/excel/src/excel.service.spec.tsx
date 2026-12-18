import { Blob as NodeBlob } from 'node:buffer';
import { renderHook } from '@testing-library/react';
import ExcelJS, { type Worksheet } from 'exceljs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FilePickerCancelledError } from '@sdcorejs/utils/errors';
import { BrowserUtilities } from '@sdcorejs/utils/fns';
import { SdCoreProvider } from '../../../core/index.js';
import { SdExcelService, useSdExcel } from '../index.js';

const excel = new SdExcelService();
const saved: { blob: Blob; name?: string }[] = [];
beforeEach(() => {
  saved.length = 0;
  // The Blob of jsdom cannot be read back.
  vi.stubGlobal('Blob', NodeBlob);
  vi.spyOn(BrowserUtilities, 'downloadBlob').mockImplementation(
    (blob, name) => void saved.push({ blob, name }),
  );
  return () => void vi.unstubAllGlobals();
});
async function open() {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await saved[0]!.blob.arrayBuffer());
  return workbook;
}
const rows = (sheet?: Worksheet) =>
  sheet
    ?.getRows(1, sheet.rowCount)
    ?.map((row) => Array.from({ length: sheet.columnCount }, (_, at) => row.getCell(at + 1).value ?? ''));
const fileOf = (content: Uint8Array<ArrayBuffer> | string) => {
  const data = new NodeBlob([content]);
  return Object.assign(new File([], 'a.xlsx'), { arrayBuffer: () => data.arrayBuffer() });
};

const columns = [
  { field: 'code', title: 'Mã đơn', required: true, width: '140px' },
  { field: 'total', title: 'Tổng tiền', description: 'Đã gồm thuế' },
];

describe('export', () => {
  it('writes the keys, titles, descriptions and rows', async () => {
    await excel.export({
      columns,
      items: [
        { code: 'DH-1', total: 0 },
        { code: null, total: 1.5 },
      ],
      fileName: 'don-hang.xlsx',
    });
    expect(saved[0]!.name).toBe('don-hang.xlsx');
    expect(saved[0]!.blob.type).toContain('spreadsheetml');
    const sheet = (await open()).getWorksheet('data');
    expect(rows(sheet)).toEqual([
      ['code', 'total'],
      ['Mã đơn', 'Tổng tiền'],
      ['', 'Đã gồm thuế'],
      ['DH-1', 0],
      ['', 1.5],
    ]);
    expect(sheet?.getColumn(1).width).toBe(20);
    expect(sheet?.getCell('A2').fill).toMatchObject({ fgColor: { argb: 'FF1744' } });
    expect(sheet?.getCell('B2').fill).toMatchObject({ fgColor: { argb: '143180' } });
    // A whole number shows no decimal point.
    expect(sheet?.getCell('B4').numFmt).toBe('0');
    expect(sheet?.getCell('B5').numFmt).toBeUndefined();
  });
  it('formats numbers and dates, never text', async () => {
    const day = { field: 'day', title: 'Ngày', numFmt: 'dd/mm/yyyy' };
    await excel.export({
      columns: [day],
      items: [{ day: 46323 }, { day: new Date(0) }, { day: '28/10/2026' }],
    });
    const sheet = (await open()).getWorksheet('data');
    const formats = [3, 4, 5].map((row) => sheet?.getCell(row, 1).numFmt);
    expect(formats).toEqual(['dd/mm/yyyy', 'dd/mm/yyyy', undefined]);
    expect(sheet?.getCell('A5').value).toBe('28/10/2026');
  });
  it('shows a date as a date without numFmt, also after text', async () => {
    const day = new Date(Date.UTC(2026, 11, 18));
    await excel.export({
      columns: [{ field: 'day', title: 'Ngày' }],
      items: [{ day: 'chưa rõ' }, { day }],
      sheets: [
        { name: 'Lịch', headers: [{ value: 'on', display: 'Ngày' }], items: [{ on: 'trống' }, { on: day }] },
      ],
    });
    const workbook = await open();
    expect(workbook.getWorksheet('data')?.getCell('A4').value).toEqual(day);
    expect(workbook.getWorksheet('Lịch')?.getCell('A4').value).toEqual(day);
  });
  it('keeps text that looks like a formula as text, in every sheet', async () => {
    await excel.export({
      columns: [{ field: 'a', title: '=1+1' }],
      items: [{ a: '=HYPERLINK("http://evil.example")' }, { a: '+84900000000' }, { a: '-5' }, { a: "'ok" }],
      sheets: [
        { name: 'Danh mục', headers: [{ value: 'id', display: '' }], items: [{ id: '@x' }] },
        { name: '', headers: [], items: [] },
      ],
    });
    const workbook = await open();
    expect(rows(workbook.getWorksheet('data'))?.flat()).toEqual([
      'a',
      "'=1+1",
      '\'=HYPERLINK("http://evil.example")',
      "'+84900000000",
      "'-5",
      "'ok",
    ]);
    expect(rows(workbook.getWorksheet('Danh mục'))?.flat()).toEqual(['id', 'id', "'@x"]);
    expect(workbook.worksheets).toHaveLength(2);
  });
  it('names the column without a key or a title', async () => {
    const without = (field: string, title: string) => [columns[0]!, { field, title }];
    await expect(excel.export({ columns: without('', 'B'), items: [] })).rejects.toThrow(
      'Column 2: Field is required',
    );
    await expect(excel.generateTemplate({ columns: without('b', '') })).rejects.toThrow(
      'Column 2: Title is required',
    );
    await expect(excel.generateTemplate({ columns: null as never })).rejects.toThrow('must be an array');
  });
});

it('creates a template with colors, required columns and lists', async () => {
  await excel.generateTemplate({
    fileName: 'mau.xlsx',
    columns: [columns[0]!, { field: 'unit', title: 'Đơn vị', fill: 'FFEB3B', fontColor: '222222' }],
    sheets: [{ name: 'Danh mục', headers: [{ value: 'id', display: 'Mã' }], items: [{ id: 'kg' }] }],
  });
  const workbook = await open();
  const sheet = workbook.getWorksheet('template');
  expect(rows(sheet)).toEqual([
    ['code', 'unit'],
    ['Mã đơn', 'Đơn vị'],
  ]);
  expect(sheet?.getCell('A1').fill).toMatchObject({ fgColor: { argb: 'FF1744' } });
  expect(sheet?.getCell('B2').fill).toMatchObject({ fgColor: { argb: 'FFEB3B' } });
  expect(sheet?.getCell('B2').font).toMatchObject({ bold: true, color: { argb: '222222' } });
  expect(rows(workbook.getWorksheet('Danh mục'))).toEqual([['id'], ['Mã'], ['kg']]);
});

it('writes CSV that Excel reads', async () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 17, 9, 5, 3), toFake: ['Date'] });
  await excel.exportCSV({
    columns: [
      { field: 'a', title: 'Tên, địa chỉ' },
      { field: 'b', title: 'B' },
    ],
    items: [
      { a: 'Nói "có"', b: 0 },
      { a: '=1', b: null },
      { a: 'Dòng 1\nDòng 2', b: -5 },
    ],
  });
  vi.useRealTimers();
  expect(saved[0]!.name).toBe('CSV_2026-12-17-09-05-03.csv');
  const bytes = new Uint8Array(await saved[0]!.blob.arrayBuffer());
  expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  expect(new TextDecoder().decode(bytes)).toBe(
    ['"Tên, địa chỉ",B', '"Nói ""có""",0', "'=1,", '"Dòng 1\nDòng 2",-5'].join('\r\n'),
  );
});

describe('parse', () => {
  async function book(fill: (sheet: Worksheet) => void) {
    const workbook = new ExcelJS.Workbook();
    fill(workbook.addWorksheet('A'));
    return fileOf(new Uint8Array(await workbook.xlsx.writeBuffer()));
  }
  it('reads rows by the keys of the first row', async () => {
    const file = await book((sheet) => {
      sheet.addRow([' code ', null, 'note', '__proto__']);
      sheet.addRow([' DH-1 ', 'no key', 'SET_EMPTY', 'x']);
      sheet.addRow([]);
      sheet.addRow([{ richText: [{ text: 'DH' }, { text: '-2' }] }, 1, 'SET_NULL']);
      sheet.addRow([{ text: 'DH-3', hyperlink: 'https://example.com' }, 1, { formula: '1+1', result: 2 }]);
    });
    const { items, file: same } = await excel.parse(file);
    expect(same).toBe(file);
    expect(items.map(({ code, note }) => [code, note])).toEqual([
      ['DH-1', ''],
      ['DH-2', null],
      ['DH-3', 2],
    ]);
    // A key from the file never reaches the prototype.
    expect(Object.keys(items[0]!)).toEqual(['code', 'note', '__proto__']);
    expect(Object.getPrototypeOf(items[0])).toBe(Object.prototype);
  });
  it('explains a file it cannot read, in the language of the page', async () => {
    const english = renderHook(() => useSdExcel(), {
      wrapper: ({ children }) => (
        <SdCoreProvider configuration={{ language: 'en' }}>{children}</SdCoreProvider>
      ),
    }).result.current;
    await expect(english.parse(fileOf(''))).rejects.toThrow('Could not read file content');
    await expect(excel.parse(fileOf(''))).rejects.toThrow('Không đọc được nội dung file');
    await expect(excel.parse(fileOf('not a workbook'))).rejects.toThrow();
  });
});

it('reads the chosen file and returns nothing after cancel', async () => {
  const pick = vi.spyOn(BrowserUtilities, 'upload');
  pick.mockRejectedValueOnce(new FilePickerCancelledError());
  await expect(excel.upload()).resolves.toEqual({ items: [], file: null });
  pick.mockRejectedValueOnce(new Error('Quá 10 MB'));
  await expect(excel.upload()).rejects.toThrow('Quá 10 MB');
  expect(pick).toHaveBeenCalledWith({ extensions: ['xlsx'], maxSizeInMb: 10 });
});
