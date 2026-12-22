import type { PagingReq } from '@sdcorejs/utils/models';
import { expect, expectTypeOf, it } from 'vitest';
import type { SdTableColumn, SdTableColumnNormal, SdTableOption, SdTableSearchValue } from '../index.js';

type Row = { id: number; team: { name: string } };
it('ties paths, callbacks and async paging to the row type', async () => {
  const rows = [{ id: 0, team: { name: 'Earth' } }];
  const columns: SdTableColumn<Row>[] = [{ type: 'string', field: 'team.name', title: 'Team' }];
  const local: SdTableOption<Row> = { type: 'local', rowKey: 'id', columns, items: () => rows };
  const server: SdTableOption<Row> = {
    type: 'server',
    columns,
    items: async (request, paging) => {
      expectTypeOf(paging).toEqualTypeOf<PagingReq<Row>>();
      return { items: request.pageNumber === 0 ? rows : [], total: 1 };
    },
  };
  expect(await local.items()).toEqual(rows);
  const page = { pageSize: 20, pageNumber: 0 };
  expect(await server.items({ ...page, rawColumnFilter: {}, columnOperator: {} }, page)).toEqual({
    items: rows,
    total: 1,
  });
  expectTypeOf<'team.address'>().not.toExtend<SdTableColumnNormal<Row>['field']>();
  expectTypeOf<() => Promise<{ items: Row[] }>>().not.toExtend<typeof server.items>();
});
it('types the filter option, the search value and the new column types', () => {
  const columns: SdTableColumn<Row>[] = [
    { type: 'date', field: 'team.name', title: 'Day', filter: { type: 'split-date' } },
    {
      type: 'values',
      field: 'id',
      title: 'Id',
      option: { items: [{ id: 0, label: 'Zero' }], valueField: 'id', displayField: 'label' },
    },
  ];
  const option: SdTableOption<Row> = {
    type: 'server',
    columns,
    items: async () => ({ items: [], total: 0 }),
    onFilter: (request, { searchValid }) => {
      expectTypeOf(request.search).toEqualTypeOf<SdTableSearchValue | undefined>();
      expectTypeOf(searchValid).toBeBoolean();
    },
    filter: {
      mode: 'query-bar',
      applyOn: 'search',
      savedFilters: { key: 'orders' },
      queryBar: { editor: 'popover', pinned: ['region'] },
      search: {
        containFields: ['team.name'],
        filters: [{ field: 'region', title: 'Region', type: 'string', required: true }],
      },
    },
  };
  expect(option.filter?.mode).toBe('query-bar');
  // @ts-expect-error values columns need their option
  const missing: SdTableColumn<Row> = { type: 'values', field: 'id', title: 'Id' };
  expect(missing.type).toBe('values');
});
