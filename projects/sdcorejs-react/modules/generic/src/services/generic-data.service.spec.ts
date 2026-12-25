import { describe, it, expect, beforeEach, vi, type Mock } from 'vitest';
import type { PagingReq } from '@sdcorejs/utils/models';
import type {
  SdGenericAdapter,
  SdGenericRecord,
  SdGenericSchema,
  SdGenericSearchReq,
} from '../models/index.js';
import { SdGenericScope } from '../registry/generic-scope.js';
import { SdGenericDataService } from './generic-data.service.js';

const schema = (): SdGenericSchema => ({
  version: 1,
  module: 'tms',
  entity: 'order',
  general: {
    label: 'Order',
    properties: [
      { key: 'id', label: 'Id', dataType: 'number', system: true },
      { key: 'code', label: 'Code', dataType: 'string' },
      {
        key: 'customer',
        label: 'Customer',
        dataType: 'relation',
        relation: { entity: 'customer', displayField: 'name' },
      },
      {
        key: 'warehouse',
        label: 'Warehouse',
        dataType: 'relation',
        relation: { module: 'wms', entity: 'warehouse', displayField: 'name' },
      },
    ],
  },
});

const stubAdapter = (module: string, withSearch: boolean) => {
  const adapter = {
    module,
    schema: vi.fn<SdGenericAdapter['schema']>(),
    query: vi.fn<SdGenericAdapter['query']>(),
    detail: vi.fn<SdGenericAdapter['detail']>(),
    create: vi.fn<SdGenericAdapter['create']>(),
    update: vi.fn<SdGenericAdapter['update']>(),
    delete: vi.fn<SdGenericAdapter['delete']>(),
    search: vi.fn<NonNullable<SdGenericAdapter['search']>>(),
  };
  adapter.query.mockResolvedValue({ items: [{ id: 1, name: 'Main' }], total: 1 });
  adapter.search.mockResolvedValue([{ id: 7, name: 'Lan' }]);
  adapter.create.mockImplementation(async (_entity, data) => ({ id: 99, ...data }));
  adapter.update.mockImplementation(async (_entity, id, data) => ({ id, ...data }));
  if (!withSearch) delete (adapter as Partial<typeof adapter>).search;
  return adapter;
};

describe('SdGenericDataService', () => {
  let tms: ReturnType<typeof stubAdapter>;
  let wms: ReturnType<typeof stubAdapter>;
  let entitySearch: Mock<(req: SdGenericSearchReq) => Promise<SdGenericRecord[]>>;
  let beforeSave: Mock;
  let afterSave: Mock;
  let service: SdGenericDataService;

  beforeEach(() => {
    tms = stubAdapter('tms', true);
    wms = stubAdapter('wms', false);
    entitySearch = vi.fn().mockResolvedValue([{ id: 5, name: 'Ha' }]);
    beforeSave = vi.fn().mockImplementation(async ({ data }) => ({ ...data, source: 'portal' }));
    afterSave = vi.fn();
    service = new SdGenericDataService(
      new SdGenericScope({ adapters: [tms, wms] }, [
        { module: 'tms', entity: 'vip', search: entitySearch },
        { module: 'tms', entity: 'order', hooks: { beforeSave, afterSave } },
      ]),
    );
  });

  it('passes the list request to the adapter unchanged', async () => {
    const req: PagingReq = {
      pageNumber: 0,
      pageSize: 20,
      orders: [{ field: 'code', direction: 'ASC' }],
      filters: [],
    };
    await service.query('tms', 'order', req);
    expect(tms.query).toHaveBeenCalledWith('order', req);
  });

  it('searches with the entity search, then the adapter search, then query', async () => {
    const req: SdGenericSearchReq = { term: 'a', fields: ['name'], valueField: 'id' };
    expect(await service.search('tms', 'vip', req)).toEqual([{ id: 5, name: 'Ha' }]);
    expect(entitySearch).toHaveBeenCalledWith(req);
    expect(tms.search).not.toHaveBeenCalled();

    expect(await service.search('tms', 'customer', req)).toEqual([{ id: 7, name: 'Lan' }]);
    expect(tms.search).toHaveBeenCalledWith('customer', req);

    expect(
      await service.search('wms', 'warehouse', { values: [1], fields: ['name'], valueField: 'id' }),
    ).toEqual([{ id: 1, name: 'Main' }]);
    expect(wms.query).toHaveBeenCalledWith(
      'warehouse',
      expect.objectContaining({ filters: [{ field: 'id', operator: 'IN', data: [1] }] }),
    );
  });

  it('serves relation options as strings and saves the original value type', async () => {
    const items = await service.relationItems(
      {
        module: 'tms',
        entity: 'customer',
        valueField: 'id',
        displayField: 'name',
        searchFields: 'name',
        display: '',
      },
      { term: 'L' },
    );
    expect(items).toEqual([{ value: '7', label: 'Lan', data: { id: 7, name: 'Lan' } }]);
    await service.save(schema(), 'create', { code: 'SO1', customer: '7' });
    expect(tms.create).toHaveBeenCalledWith('order', expect.objectContaining({ code: 'SO1', customer: 7 }));
  });

  it('turns stored relation values into option strings for the form and back on save', async () => {
    const value = service.toFormValue(schema(), { id: 3, code: 'SO3', customer: 7, warehouse: [1, 2] });
    expect(value).toEqual({ id: 3, code: 'SO3', customer: '7', warehouse: ['1', '2'] });
    await service.save(schema(), 'update', value, '3');
    expect(tms.update).toHaveBeenCalledWith(
      'order',
      '3',
      expect.objectContaining({ customer: 7, warehouse: [1, 2] }),
    );
  });

  it('looks option strings up with the original value type', async () => {
    service.toFormValue(schema(), { id: 3, code: 'SO3', customer: 7 });
    const params = {
      module: 'tms',
      entity: 'customer',
      valueField: 'id',
      displayField: 'name',
      searchFields: 'name',
      display: '',
    };
    await service.relationItems(params, { values: ['7'] });
    expect(tms.search).toHaveBeenCalledWith('customer', expect.objectContaining({ values: [7] }));
  });

  it('remembers at most 500 option values per relation, forgetting the oldest first', async () => {
    for (let id = 1; id <= 501; id++) service.toFormValue(schema(), { id, code: `SO${id}`, customer: id });
    const params = {
      module: 'tms',
      entity: 'customer',
      valueField: 'id',
      displayField: 'name',
      searchFields: 'name',
      display: '',
    };
    await service.relationItems(params, { values: ['1', '501'] });
    expect(tms.search).toHaveBeenCalledWith('customer', expect.objectContaining({ values: ['1', 501] }));
  });

  it('runs beforeSave on the payload and afterSave once after success', async () => {
    const result = await service.save(schema(), 'create', { id: 1, code: 'SO1' });
    expect(beforeSave).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'create', data: { code: 'SO1' } }),
    );
    expect(tms.create).toHaveBeenCalledWith('order', { code: 'SO1', source: 'portal' });
    expect(afterSave).toHaveBeenCalledTimes(1);
    expect(afterSave).toHaveBeenCalledWith(expect.objectContaining({ action: 'create', result }));
  });

  it('does not run afterSave when the adapter fails', async () => {
    tms.update.mockRejectedValue(new Error('conflict'));
    await expect(service.save(schema(), 'update', { code: 'X' }, '1')).rejects.toThrow('conflict');
    expect(afterSave).not.toHaveBeenCalled();
  });

  it('labels related records with the display template for table lookups', async () => {
    const property = {
      ...schema().general.properties[2]!,
      relation: { entity: 'customer', displayField: 'name', display: '#${id} ${name}' },
    };
    const records = await service.relationViews(schema(), property)(['7']);
    expect(records).toEqual([{ id: 7, name: 'Lan', $label: '#7 Lan' }]);
    expect(tms.search).toHaveBeenCalledWith(
      'customer',
      expect.objectContaining({ values: ['7'], valueField: 'id' }),
    );
  });

  it('rejects calls for a module without an adapter', async () => {
    await expect(service.query('nope', 'x', {})).rejects.toThrow(/nope/);
  });
});
