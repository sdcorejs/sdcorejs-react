import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { SdGenericAdapter, SdGenericSchema, SdGenericSchemaStore } from '../models/index.js';
import { SdGenericScope } from '../registry/generic-scope.js';
import { SdGenericSchemaService } from './generic-schema.service.js';

const base = (): SdGenericSchema => ({
  version: 1,
  module: 'tms',
  entity: 'order',
  general: {
    label: 'Order',
    properties: [
      { key: 'code', label: 'Code', dataType: 'string' },
      { key: 'name', label: 'Name', dataType: 'string' },
    ],
  },
});

const STORAGE_KEY = 'sd-generic:configuration:tms.order';

const stubStore = () => ({
  get: vi.fn<SdGenericSchemaStore['get']>().mockResolvedValue(null),
  set: vi.fn<SdGenericSchemaStore['set']>().mockResolvedValue(undefined),
});

describe('SdGenericSchemaService', () => {
  let adapter: SdGenericAdapter;
  let store: ReturnType<typeof stubStore> | undefined;

  const setup = (
    options: { store?: boolean; entitySchema?: (schema: SdGenericSchema) => SdGenericSchema } = {},
  ) => {
    store = options.store ? stubStore() : undefined;
    adapter = {
      module: 'tms',
      schema: vi.fn().mockImplementation(async () => base()),
      query: async () => ({ items: [], total: 0 }),
      detail: async () => ({}),
      create: async () => ({}),
      update: async () => ({}),
      delete: async () => undefined,
      ...(store ? { schemaStore: store } : {}),
    };
    return new SdGenericSchemaService(
      new SdGenericScope(
        { adapters: [adapter] },
        options.entitySchema ? [{ module: 'tms', entity: 'order', schema: options.entitySchema }] : [],
      ),
    );
  };

  beforeEach(() => localStorage.removeItem(STORAGE_KEY));
  afterEach(() => localStorage.removeItem(STORAGE_KEY));

  it('uses the adapter schema when nothing is stored', async () => {
    const service = setup({ store: true });
    const resolved = await service.resolve('tms', 'order');
    expect(resolved.schema).toEqual(base());
    expect(resolved.invalid).toBe(false);
    expect(store!.get).toHaveBeenCalledWith('order');
  });

  it('applies the entity schema function, then the stored configuration', async () => {
    const entitySchema = (schema: SdGenericSchema) => ({
      ...schema,
      general: {
        ...schema.general,
        properties: schema.general.properties.map((p) =>
          p.key === 'code' ? { ...p, label: 'Order code' } : p,
        ),
      },
    });
    const service = setup({ store: true, entitySchema });
    expect((await service.resolve('tms', 'order')).schema.general.properties.map((p) => p.label)).toEqual([
      'Order code',
      'Name',
    ]);

    const stored = base();
    stored.general.properties[1]!.label = 'Customer name';
    stored.general.properties[0]!.label = 'Order code';
    store!.get.mockResolvedValue(stored);
    service.invalidate('tms', 'order');
    expect((await service.resolve('tms', 'order')).schema.general.properties.map((p) => p.label)).toEqual([
      'Order code',
      'Customer name',
    ]);
  });

  it('keeps the configuration in localStorage when the adapter has no store', async () => {
    const service = setup();
    const next = base();
    next.general.label = 'Sales order';
    expect(await service.save('tms', 'order', next)).toEqual([]);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).general.label).toBe('Sales order');
    expect((await service.resolve('tms', 'order')).schema.general.label, 'cache cleared after save').toBe(
      'Sales order',
    );
  });

  it('falls back to the default configuration and warns when the stored one is invalid', async () => {
    const warn = vi.spyOn(console, 'warn');
    const service = setup({ store: true });
    store!.get.mockResolvedValue({ ...base(), version: 2 } as never);
    const resolved = await service.resolve('tms', 'order');
    expect(resolved.invalid).toBe(true);
    expect(resolved.schema).toEqual(base());
    expect(resolved.issues.map((issue) => issue.code)).toContain('version');
    expect(warn).toHaveBeenCalled();
  });

  it('treats unreadable localStorage content as an invalid configuration', async () => {
    vi.spyOn(console, 'warn');
    localStorage.setItem(STORAGE_KEY, '{not json');
    const resolved = await setup().resolve('tms', 'order');
    expect(resolved.invalid).toBe(true);
    expect(resolved.schema).toEqual(base());
  });

  it('falls back to the default configuration when a stored member has the wrong type', async () => {
    vi.spyOn(console, 'warn');
    const service = setup({ store: true });
    store!.get.mockResolvedValue({ ...base(), list: { columns: {} } } as never);
    const resolved = await service.resolve('tms', 'order');
    expect(resolved.invalid).toBe(true);
    expect(resolved.schema).toEqual(base());
  });

  it('treats unavailable localStorage as no stored configuration', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    const resolved = await setup().resolve('tms', 'order');
    expect(resolved.invalid).toBe(false);
    expect(resolved.schema).toEqual(base());
  });

  it('drops dangling references without invalidating the configuration', async () => {
    const service = setup({ store: true });
    store!.get.mockResolvedValue({ ...base(), list: { columns: [{ key: 'gone' }, { key: 'code' }] } });
    const resolved = await service.resolve('tms', 'order');
    expect(resolved.invalid).toBe(false);
    expect(resolved.schema.list!.columns!.map((column) => column.key)).toEqual(['code']);
    expect(resolved.added).toEqual([]);
  });

  it('refuses to save an invalid configuration and does not call the store', async () => {
    const service = setup({ store: true });
    const issues = await service.save('tms', 'order', { ...base(), import: { upsertKey: 'gone' } });
    expect(issues.map((issue) => issue.code)).toEqual(['reference-dangling']);
    expect(store!.set).not.toHaveBeenCalled();
  });

  // External filters are declared in code (backend schema or provideSdGenericEntity); a stored configuration
  // neither carries nor contributes them.
  const withCodeFilters = (schema: SdGenericSchema): SdGenericSchema => ({
    ...schema,
    list: { ...schema.list, externalFilters: [{ key: 'code' }] },
  });

  it('never stores list.externalFilters, even when the effective schema has them', async () => {
    const service = setup({ store: true, entitySchema: withCodeFilters });
    const { schema } = await service.resolve('tms', 'order');
    expect(schema.list?.externalFilters).toEqual([{ key: 'code' }]);

    expect(await service.save('tms', 'order', schema)).toEqual([]);
    const saved = store!.set.mock.lastCall![1];
    expect(saved.list && 'externalFilters' in saved.list).toBe(false);
  });

  it('ignores list.externalFilters of a stored configuration without an issue and keeps the code-declared ones', async () => {
    const service = setup({ store: true, entitySchema: withCodeFilters });
    store!.get.mockResolvedValue({
      ...base(),
      list: { columns: [{ key: 'name' }], externalFilters: [{ key: 'ghost' }, { key: 'name' }] },
    });
    const resolved = await service.resolve('tms', 'order');
    expect(resolved.invalid).toBe(false);
    expect(resolved.issues.filter((issue) => issue.path.includes('externalFilters'))).toEqual([]);
    expect(resolved.schema.list?.externalFilters).toEqual([{ key: 'code' }]);
    expect(resolved.schema.list?.columns?.map((column) => column.key)).toEqual(['name']);
  });

  it('caches the resolved schema per module and entity', async () => {
    const service = setup({ store: true });
    await service.resolve('tms', 'order');
    await service.resolve('tms', 'order');
    expect(adapter.schema).toHaveBeenCalledTimes(1);
  });

  it('rejects when no adapter is registered for the module', async () => {
    const service = setup({ store: true });
    await expect(service.resolve('nope', 'order')).rejects.toThrow(/nope/);
  });
});
