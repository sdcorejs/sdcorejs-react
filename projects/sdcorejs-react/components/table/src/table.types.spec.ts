import type { PagingReq } from '@sdcorejs/utils/models';
import { expect, expectTypeOf, it } from 'vitest';
import type {
  ISdTableConfiguration,
  SdTableColumn,
  SdTableColumnNormal,
  SdTableOption,
  SdTableSearchValue,
} from '../index.js';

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
it('types tree rows, groups, totals, reordering and badges', () => {
  type Item = Row & { cost: number; due: string; done: boolean };
  const option: SdTableOption<Item> = {
    type: 'local',
    items: () => [],
    configurationKey: 'compact',
    columns: [
      {
        type: 'number',
        field: 'cost',
        title: 'Cost',
        aggregate: 'AVERAGE',
        cell: { copiable: true },
      },
      {
        type: 'date',
        field: 'due',
        title: 'Due',
        aggregate: (items, { kind }) => {
          expectTypeOf(items).toEqualTypeOf<readonly Item[]>();
          expectTypeOf(kind).toEqualTypeOf<'total' | 'group' | 'tree'>();
          return items.length;
        },
      },
      {
        type: 'boolean',
        field: 'done',
        title: 'Done',
        aggregate: { calculate: 'COUNT', templateRef: ({ value }) => String(value) },
        useBadge: (value, row) => {
          expectTypeOf(row).toEqualTypeOf<Item>();
          return value ? { color: 'success', type: 'tag' } : undefined;
        },
      },
      { type: 'string', field: 'team.name', title: 'Team', htmlTemplate: (value) => `<b>${value}</b>` },
    ],
    tree: {
      loadType: 'lazy',
      hasChildren: ({ id }) => id > 0,
      onExpandChildren: async (row) => {
        expectTypeOf(row).toEqualTypeOf<Item>();
        return [row];
      },
    },
    aggregate: { scope: 'filtered', group: true, tree: { items: 'roots', subtotal: true } },
    rowReorder: {
      enabled: true,
      onChange: (rows, moved, from, to) => {
        expectTypeOf(rows).toEqualTypeOf<Item[]>();
        expectTypeOf(moved).toEqualTypeOf<Item>();
        expectTypeOf([from, to]).toEqualTypeOf<number[]>();
      },
    },
  };
  expect(option.columns).toHaveLength(4);
  const group: SdTableOption<Item>['group'] = { fields: ['team.name'], collapsible: true };
  // @ts-expect-error a group needs fields of the row
  const unknown: SdTableOption<Item>['group'] = { fields: ['city'] };
  expect([group?.fields, unknown?.fields]).toEqual([['team.name'], ['city']]);
  // @ts-expect-error text has nothing to add up
  const text: SdTableColumn<Item> = { type: 'string', field: 'due', title: 'Due', aggregate: 'SUM' };
  expect(text.type).toBe('string');
  const entry: ISdTableConfiguration = { key: 'compact', paginate: { pageSize: 10, pages: [10, 20] } };
  expect(entry.key).toBe('compact');
});
