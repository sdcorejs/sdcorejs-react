import { describe, it, expect, beforeEach, vi, type Mock } from 'vitest';
import { SD_GENERIC_RELATION_CATALOG } from '../core/index.js';
import type { SdGenericDataService } from './generic-data.service.js';
import { sdGenericRelationCatalog } from './generic-relation-catalog.js';

describe('generic relation catalog', () => {
  const params = {
    module: 'tms',
    entity: 'customer',
    valueField: 'id',
    displayField: 'name',
    searchFields: 'name',
    display: '',
  };
  let data: { relationItems: Mock };
  let service: SdGenericDataService;

  beforeEach(() => {
    data = { relationItems: vi.fn().mockResolvedValue([{ value: '7', label: 'Lan' }]) };
    service = data as unknown as SdGenericDataService;
  });

  it('is the catalog that relation fields point to', () => {
    const catalog = sdGenericRelationCatalog(service);
    expect(catalog.id).toBe(SD_GENERIC_RELATION_CATALOG);
    expect(catalog.params!.map((param) => param.name)).toEqual([
      'module',
      'entity',
      'valueField',
      'displayField',
      'searchFields',
      'display',
    ]);
  });

  it('loads, searches and labels through the data service', async () => {
    const catalog = sdGenericRelationCatalog(service);
    const context = { field: {} as never, value: {}, variables: {} };
    expect(await catalog.load(params, context)).toEqual([{ value: '7', label: 'Lan' }]);
    expect(data.relationItems).toHaveBeenCalledWith(params, {});
    await catalog.search!('la', params, context);
    expect(data.relationItems).toHaveBeenCalledWith(params, { term: 'la' });
    expect(await catalog.labels!(['7'], params)).toEqual([{ value: '7', label: 'Lan' }]);
    expect(data.relationItems).toHaveBeenCalledWith(params, { values: ['7'] });
  });
});
