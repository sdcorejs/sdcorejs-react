import { expect, it, vi } from 'vitest';
import {
  excelColumns,
  excelDate,
  exportColumns,
  exportLimit,
  exportRows,
  readExport,
} from './table-export.js';
import type { SdTableColumn, SdTableColumnNormal, SdTableOption } from './table.types.js';

type Row = { id: number; name: string; price: number; due: string; done: boolean };
const toFormat = (value: unknown, format: string) => {
  const date = new Date(String(value));
  const two = (part: number) => String(part).padStart(2, '0');
  const day = [String(date.getFullYear()).padStart(4, '0'), two(date.getMonth() + 1), two(date.getDate())];
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(two).join(':');
  if (format === 'HH:mm:ss') return time;
  if (format.startsWith('dd')) return day.reverse().join('/') + (format.includes('HH') ? ' ' + time : '');
  return day.join('/') + (format.includes('HH') ? ' ' + time : '');
};
const rows = (count: number, first = 0) => Array.from({ length: count }, (_, index) => first + index);
const all = async (items: number[]) => items;
const progress = vi.fn();

it('reads page by page up to the total, a batch at a time', async () => {
  progress.mockClear();
  const read = vi.fn(async (page: number, size: number) => ({
    items: rows(Math.min(size, 25 - page * size), page * size),
    total: 25,
  }));
  const result = await readExport({ total: 25, pageSize: 10, batch: 2, read, write: all, progress });
  expect(result).toEqual({ rows: rows(25), read: 25, total: 25 });
  expect(read.mock.calls).toEqual([
    [0, 10],
    [1, 10],
    [2, 10],
  ]);
  expect(progress.mock.calls).toEqual([[80], [100]]);
});

it('reads until the source ends when nobody knows the total', async () => {
  const pages = [rows(10), rows(10, 10), rows(3, 20), rows(1, 99)];
  const plain = await readExport({
    pageSize: 10,
    batch: 1,
    read: (page) => pages[page]!,
    write: all,
    progress,
  });
  expect(plain.rows).toEqual(rows(23));
  // `hasMore` decides, not the number of rows.
  const short = await readExport({
    pageSize: 10,
    batch: 1,
    read: (page) => ({ items: rows(4, page * 4), hasMore: page < 2 }),
    write: all,
    progress,
  });
  expect(short.rows).toEqual(rows(12));
  const none = await readExport({ total: 0, pageSize: 10, batch: 1, read: vi.fn(), write: all, progress });
  expect(none.rows).toEqual([]);
});

it('stops above the limit, also when the total grows', async () => {
  const read = (page: number, size: number) => ({ items: rows(size, page * size), total: 60 });
  expect(
    await readExport({ total: 20, limit: 50, pageSize: 10, batch: 1, read, write: all, progress }),
  ).toMatchObject({
    rows: [],
    exceeded: 60,
  });
  const endless = await readExport({
    limit: 25,
    pageSize: 10,
    batch: 1,
    read: (page, size) => rows(size, page * size),
    write: all,
    progress,
  });
  expect(endless).toMatchObject({ rows: [], exceeded: 30 });
  expect([
    exportLimit({ max: 0 }),
    exportLimit({ max: NaN }),
    exportLimit({ max: 5 }),
    exportLimit(),
  ]).toEqual([undefined, undefined, 5, undefined]);
});

it('writes dates as the numbers of Excel', () => {
  expect(excelDate('2026-12-23T18:00:00', 'date', toFormat)).toBe(46379);
  expect(excelDate('2026-12-23T18:00:00', 'datetime', toFormat)).toBe(46379.75);
  expect(excelDate('2026-12-23T06:00:00', 'time', toFormat)).toBe(0.25);
  expect(excelDate('1900-02-28T00:00:00', 'date', toFormat)).toBe(59);
  expect(excelDate('1900-03-01T00:00:00', 'date', toFormat)).toBe(61);
  expect(excelDate('1850-01-02T00:00:00', 'date', toFormat)).toBe('02/01/1850');
  expect(excelDate('x', 'date', () => '')).toBe('');
});

const name: SdTableColumnNormal<Row> = { field: 'name', type: 'string', title: 'Name', width: '200px' };
const price: SdTableColumnNormal<Row> = { field: 'price', type: 'number', title: 'Price' };
const due: SdTableColumnNormal<Row> = { field: 'due', type: 'datetime', title: 'Due' };
const done: SdTableColumnNormal<Row> = {
  field: 'done',
  type: 'boolean',
  title: 'Done',
  option: { displayOnTrue: 'Yes', displayOnFalse: 'No' },
};
const option = (columns: SdTableColumn<Row>[], own?: SdTableOption<Row>['export']): SdTableOption<Row> => ({
  type: 'local',
  items: () => [],
  columns,
  export: own,
});

it('takes the shown columns without the ones kept out, then the ones of the option', () => {
  const secret: SdTableColumnNormal<Row> = { ...price, export: { disabled: true } };
  const group: SdTableColumn<Row> = {
    type: 'children',
    field: 'g',
    title: 'G',
    children: [due],
    export: { disabled: true },
  };
  const settings = option([name, secret, group, done], {
    columns: [
      { field: 'id', title: 'Id' },
      { field: 'note', title: 'Note', export: { disabled: true } } as never,
    ],
  });
  const shown = [done, name, secret, due];
  const { own, further } = exportColumns(settings, shown);
  expect(own.map(({ field }) => field)).toEqual(['done', 'name']);
  expect(further.map(({ field }) => field)).toEqual(['id']);
  const picked = exportColumns(settings, shown, [{ field: 'name' }]);
  expect([...picked.own, ...picked.further].map(({ field }) => field)).toEqual(['name']);
  expect(exportColumns(settings, shown, []).own).toHaveLength(2);
});

it('writes the values of a row for each kind of file', async () => {
  const item: Row = { id: 7, name: 'Desk', price: 1250.5, due: '2026-12-23T18:00:00', done: false };
  const columns = {
    own: [
      {
        ...name,
        transform: (value: unknown, _: Row, info?: { isExport?: boolean }) =>
          value + (info?.isExport ? '!' : ''),
      },
      price,
      due,
      done,
    ],
    further: [{ field: 'id', title: 'Id', transform: (value: unknown) => '#' + value }],
  };
  expect(await exportRows([item], columns, 'excel', { toFormat })).toEqual([
    { name: 'Desk!', price: 1250.5, due: 46379.75, done: 'No', id: '#7' },
  ]);
  expect((await exportRows([item], columns, 'csv', { toFormat }))[0]).toMatchObject({
    due: '2026/12/23 18:00:00',
  });
  const empty = { id: 1 } as Row;
  expect(
    (await exportRows([empty], { own: [price, due, done], further: [] }, 'excel', { toFormat }))[0],
  ).toEqual({
    price: '',
    due: '',
    done: '',
  });
  const failing = { ...name, transform: () => Promise.reject(new Error('no')) };
  expect(await exportRows([item], { own: [failing], further: [] }, 'csv', { toFormat })).toEqual([
    { name: 'Desk' },
  ]);
});

it('describes the header, with a date format only for plain dates', () => {
  const own = [
    { ...name, export: { description: 'Full name' } },
    due,
    { ...due, field: 'price' as const, transform: String },
  ];
  expect(excelColumns({ own, further: [{ field: 'id', title: 'Id', width: '80px' }] })).toEqual([
    { field: 'name', title: 'Name', description: 'Full name', width: '200px' },
    { field: 'due', title: 'Due', description: undefined, width: undefined, numFmt: 'dd/mm/yyyy hh:mm:ss' },
    { field: 'price', title: 'Due', description: undefined, width: undefined },
    { field: 'id', title: 'Id', description: undefined, width: '80px' },
  ]);
});
