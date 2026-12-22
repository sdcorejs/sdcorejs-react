import { describe, expect, it } from 'vitest';
import type { SdTableOption } from './table.types.js';
import { tableFilterDefaults } from './filter/use-table-filter.js';
import {
  parseTableUrl,
  sdTableQueryParams,
  serializeTableUrl,
  tableUrlContext,
  type TableUrlState,
} from './table-url.js';

type Row = { code: string; name: string; price: number; created: string; secret: string };
const option: SdTableOption<Row> = {
  type: 'server',
  items: async () => ({ items: [], total: 0 }),
  sort: { enable: true },
  filter: {
    search: {
      containFields: ['name'],
      filters: [
        { field: 'state', title: 'State', type: 'string', default: 'open' },
        { field: 'day', title: 'Day', type: 'date' },
      ],
    },
  },
  columns: [
    { field: 'code', type: 'string', title: 'Code', sortable: true },
    {
      type: 'children',
      field: 'group',
      title: 'Group',
      children: [
        {
          field: 'price',
          type: 'number',
          title: 'Price',
          sortable: true,
          filter: { operator: { enable: true, list: ['EQUAL', 'GREATER_OR_EQUAL'], default: 'EQUAL' } },
        },
      ],
    },
    { field: 'secret', type: 'string', title: 'Secret', filter: { disabled: true } },
  ],
};
const contextOf = (own: SdTableOption<Row> = option) =>
  tableUrlContext(own, tableFilterDefaults(own), 20, [10, 20, 50]);
const context = contextOf();
const start: TableUrlState = {
  search: { term: '', filters: { state: 'open' } },
  columnFilter: {},
  columnOperator: { price: 'EQUAL' },
  pageNumber: 0,
  pageSize: 20,
};
const parse = (value: unknown, own = context) => parseTableUrl(JSON.stringify(value), own);

describe('table state in the address', () => {
  it('writes nothing for the default state', () => {
    expect(serializeTableUrl(start, context)).toBeNull();
  });

  it('writes what differs with short keys in a fixed order, and null for a cleared default', () => {
    const state: TableUrlState = {
      search: { term: 'desk', filters: { state: undefined, day: new Date('2026-03-04T00:00:00Z') } },
      columnFilter: { price: 0, code: '' },
      columnOperator: { price: 'GREATER_OR_EQUAL' },
      sort: { field: 'price', direction: 'desc' },
      pageNumber: 2,
      pageSize: 50,
    };
    const text = serializeTableUrl(state, context)!;
    expect(text).toBe(
      '{"q":{"t":"desk","f":{"day":"2026-03-04T00:00:00.000Z","state":null}},"c":{"price":0},"o":{"price":"GREATER_OR_EQUAL"},"s":["price","desc"],"p":3,"z":50}',
    );
    expect(parseTableUrl(text, context)).toEqual({
      ...state,
      search: { term: 'desk', filters: { state: null, day: new Date('2026-03-04T00:00:00Z') } },
      columnFilter: { price: 0 },
    });
  });

  it('starts reading from the defaults', () => {
    expect(parse({})).toEqual({ ...start, sort: undefined });
  });

  it('rejects text that is not a JSON object', () => {
    for (const raw of ['', '{', '[1]', '"x"', 'null', '3'])
      expect(parseTableUrl(raw, context)).toBeUndefined();
  });

  it('leaves out unknown fields and values of another kind', () => {
    const state = parse({
      q: { t: 5, f: { state: 'done', unknown: 1, __proto__: { x: 1 } } },
      c: { price: 4, secret: 'x', nope: 'x' },
      o: { price: 'CONTAIN', code: 'EQUAL' },
      s: ['secret', 'asc'],
      p: 0,
      z: 33,
    })!;
    expect(state).toEqual({
      search: { term: '', filters: { state: 'done' } },
      columnFilter: { price: 4 },
      columnOperator: { price: 'EQUAL' },
      sort: undefined,
      pageNumber: 0,
      pageSize: 20,
    });
    expect(parse({ s: ['code', 'up'], p: 1.5 })).toMatchObject({ sort: undefined, pageNumber: 0 });
  });

  it('has no page when the total is unknown, no search without fields and no filters when they are off', () => {
    const unknown = contextOf({ ...option, paginate: { total: 'unknown' } });
    expect(serializeTableUrl({ ...start, pageNumber: 3 }, unknown)).toBeNull();
    expect(parse({ p: 4, z: 50 }, unknown)).toMatchObject({ pageNumber: 0, pageSize: 50 });
    const off = contextOf({ ...option, filter: { ...option.filter, disabled: true } });
    expect(parse({ q: { t: 'x' }, c: { code: 'x' }, s: ['code', 'asc'] }, off)).toMatchObject({
      search: undefined,
      columnFilter: {},
      sort: { field: 'code', direction: 'asc' },
    });
    const kept = { ...start, columnOperator: {}, search: { term: 'x', filters: {} } };
    expect(serializeTableUrl(kept, off)).toBeNull();
  });

  it('builds a link to a table and skips empty parts', () => {
    expect(sdTableQueryParams('orders')).toEqual({});
    expect(sdTableQueryParams('orders', { search: {}, columnFilter: {}, sort: null })).toEqual({});
    const params = sdTableQueryParams('orders', {
      search: { filters: { state: 'done' } },
      columnFilter: { price: 0 },
      sort: { field: 'code', direction: 'asc' },
    });
    expect(params).toEqual({
      'table-orders': '{"q":{"f":{"state":"done"}},"c":{"price":0},"s":["code","asc"]}',
    });
    expect(parseTableUrl(params['table-orders']!, context)).toMatchObject({
      search: { filters: { state: 'done' } },
      columnFilter: { price: 0 },
    });
  });
});
