import { expect, it } from 'vitest';
import type { SdTableColumnNormal } from '../table.types.js';
import type { SdTableOptionFilter } from './filter.types.js';
import {
  isTableSavedFilter,
  readTableSavedFilter,
  serializeTableSavedFilter,
  tableFilterFields,
  tableSavedFiltersStorageKey,
  type TableFilterState,
} from './filter-fields.js';

const filter: SdTableOptionFilter = {
  savedFilters: { key: 'orders' },
  search: {
    containFields: ['code'],
    filters: [
      { field: 'region', title: 'Region', type: 'string', required: true },
      { field: 'createdAt', title: 'Created', type: 'daterange' },
      { field: 'tenant', title: 'Tenant', type: 'string', hidden: true, default: 't1' },
    ],
  },
};
const columns = [
  {
    field: 'status',
    title: 'Status',
    type: 'string',
    filter: { operator: { enable: true, default: 'CONTAIN', list: ['CONTAIN', 'EQUAL'] } },
  },
  { field: 'total', title: 'Total', type: 'number' },
] as SdTableColumnNormal[];
const fields = tableFilterFields({ filter, columns, view: 'search-bar', shownColumn: () => true });
const scope = { fields, term: true };
const defaults: TableFilterState = {
  search: {
    term: '',
    filters: { region: undefined, createdAt: { from: undefined, to: undefined }, tenant: 't1' },
  },
  columnFilter: {},
  columnOperator: { status: 'CONTAIN' },
};

it('stores saved filters per table key, in the Angular record shape', () => {
  expect(tableSavedFiltersStorageKey('orders')).toBe('sd-table:savedFilters:orders');
  expect(isTableSavedFilter({ id: '1', name: 'A', value: '{}' })).toBe(true);
  expect(isTableSavedFilter({ id: '1', name: 'A', query: {} })).toBe(false);
  const raw = serializeTableSavedFilter(
    {
      search: {
        term: ' DH ',
        filters: { region: 'north', createdAt: { from: new Date(2026, 9, 1), to: null }, tenant: 't9' },
      },
      columnFilter: { status: 'paid', total: 10 },
      columnOperator: { status: 'EQUAL' },
    },
    scope,
  );
  const record = JSON.parse(raw) as { q: { t: string; f: Record<string, unknown> }; c: unknown; o: unknown };
  expect(record.q.t).toBe('DH');
  // A field the application owns (hidden, with a default) is never saved.
  expect(Object.keys(record.q.f).sort()).toEqual(['createdAt', 'region']);
  expect(record.c).toEqual({ status: 'paid', total: 10 });
  expect(record.o).toEqual({ status: 'EQUAL' });
});

it('reads a saved filter back: dates revive, owned fields keep the current value, a dropped operator drops its value', () => {
  const current: TableFilterState = {
    ...defaults,
    search: { ...defaults.search, filters: { ...defaults.search.filters, tenant: 't2' } },
  };
  const raw = JSON.stringify({
    q: {
      t: 'DH',
      f: { region: 'north', createdAt: { from: '2026-10-01T00:00:00.000Z', to: null }, tenant: 'evil' },
    },
    c: { status: 'paid' },
    o: { status: 'EQUAL' },
  });
  const next = readTableSavedFilter(raw, scope, { defaults, current });
  expect(next?.search.term).toBe('DH');
  expect(next?.search.filters['region']).toBe('north');
  expect((next?.search.filters['createdAt'] as { from: unknown }).from).toBeInstanceOf(Date);
  expect(next?.search.filters['tenant']).toBe('t2');
  expect(next?.columnFilter).toEqual({ status: 'paid' });
  expect(next?.columnOperator['status']).toBe('EQUAL');
  // The column no longer offers BETWEEN: another operator would change the meaning, so the value goes too.
  const stale = readTableSavedFilter(
    JSON.stringify({ c: { status: 'paid' }, o: { status: 'BETWEEN' } }),
    scope,
    {
      defaults,
      current,
    },
  );
  expect(stale?.columnFilter['status']).toBeUndefined();
  expect(stale?.columnOperator['status']).toBe('CONTAIN');
  expect(readTableSavedFilter('not json', scope, { defaults, current })).toBeUndefined();
  expect(readTableSavedFilter('[]', scope, { defaults, current })).toBeUndefined();
});
