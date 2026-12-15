import type { PagingReq } from '@sdcorejs/utils/models';
import { expect, expectTypeOf, it } from 'vitest';
import type { SdTableColumn, SdTableOption } from '../index.js';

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
  expect(
    await server.items({ ...page, rawColumnFilter: {}, rawExternalFilter: {}, columnOperator: {} }, page),
  ).toEqual({ items: rows, total: 1 });
  expectTypeOf<'team.address'>().not.toExtend<SdTableColumn<Row>['field']>();
  expectTypeOf<() => Promise<{ items: Row[] }>>().not.toExtend<typeof server.items>();
});
