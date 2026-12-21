import { expect, it } from 'vitest';
import {
  createRowKey,
  initialRequest,
  localPage,
  prepareRows,
  serverPage,
  sortRequest,
} from './table-data.js';
import { SdConvertToPagingReq } from './filter/filter-request.js';
import { tableFilterDefaults } from './filter/use-table-filter.js';
import type { SdTableOption } from '../index.js';

type Row = { id: number; score: number | null; active: boolean };
const rows = [
  { id: 0, score: 0, active: false },
  { id: 1, score: null, active: true },
  { id: 2, score: 20, active: true },
  { id: 3, score: 20, active: false },
];
const option: SdTableOption<Row> = {
  type: 'local',
  items: () => rows,
  rowKey: 'id',
  columns: [
    { type: 'number', field: 'score', title: 'Score' },
    { type: 'boolean', field: 'active', title: 'Active' },
  ],
};
it('sorts stably, keeps empty values last in both directions and preserves raw input', async () => {
  const data = await prepareRows(rows, option, createRowKey());
  const asc = sortRequest(initialRequest(option, tableFilterDefaults(option)), 'score');
  const desc = sortRequest(asc, 'score');
  const ids = (req: typeof asc) => localPage(data, option, req).rows.map((row) => row.item.id);
  expect(ids(asc)).toEqual([0, 2, 3, 1]);
  expect(ids(desc)).toEqual([2, 3, 0, 1]);
  expect(ids(sortRequest(desc, 'score'))).toEqual([0, 1, 2, 3]);
  expect(ids({ ...asc, rawColumnFilter: { score: '>=20', active: false } })).toEqual([3]);
  expect(rows.map((row) => row.id)).toEqual([0, 1, 2, 3]);
  const zero = { ...asc, rawColumnFilter: { score: 0, active: false } };
  expect(ids(zero)).toEqual([0]);
  expect(SdConvertToPagingReq(zero, { columns: option.columns })).toEqual({
    pageNumber: 0,
    pageSize: 20,
    orders: [{ field: 'score', direction: 'ASC' }],
    filters: [
      { field: 'score', operator: 'EQUAL', data: 0 },
      { field: 'active', operator: 'EQUAL', data: false },
    ],
  });
});
it('uses keys including zero and rejects duplicate identity', async () => {
  const key = createRowKey();
  expect(key({ id: 0 }, 'id')).toBe(key({ id: 0 }, 'id'));
  await expect(prepareRows([rows[0]!, rows[0]!], option, key)).rejects.toThrow('Duplicate');
});
it('uses only evidence from the server when counting unknown pages', () => {
  const request = { ...initialRequest(option, tableFilterDefaults(option)), pageSize: 1 };
  expect(serverPage({ items: rows, hasMore: false }, request, true)).toEqual({
    items: [rows[0]],
    hasMore: true,
  });
  expect(serverPage({ items: [], hasMore: true }, request, true).hasMore).toBe(false);
  expect(() => serverPage({ items: [], total: 0 }, request, true)).toThrow('hasMore');
  expect(() => serverPage({ items: [], hasMore: false }, request, false)).toThrow('total');
});
