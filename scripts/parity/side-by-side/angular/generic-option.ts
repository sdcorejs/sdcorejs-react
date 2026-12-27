// One backend for the generic screens of both pages. Schemas and rows are data of the scenario, every request is an event.

type Row = Record<string, unknown>;
interface Given {
  /** Schemas by entity. */
  schemas: Record<string, unknown>;
  rows: Record<string, Row[]>;
  /** Stored configurations by entity. */
  stored: Record<string, unknown>;
  /** The message of a request that fails, by its name. */
  fail: Record<string, string>;
  display: string;
}

const custom = (on: (name: string, value: unknown) => void, id: string, rest: Row = {}) => ({
  id,
  label: 'Nút ' + id,
  icon: 'check',
  run: ({ row, rows, schema, reload }: { row?: Row; rows?: Row[]; schema: Row; reload: () => void }) => {
    on('run ' + id, { row, rows, entity: schema['entity'] });
    if (id === 'broken') throw new Error('Nút này hỏng');
    reload();
  },
  ...rest,
});

export function genericOption(on: (name: string, value: unknown) => void) {
  let given: Given = { schemas: {}, rows: {}, stored: {}, fail: {}, display: 'page' };
  const answer = async <T>(name: string, value: unknown, give: () => T): Promise<T> => {
    on(name, JSON.parse(JSON.stringify(value)));
    await new Promise((resolve) => setTimeout(resolve, 20));
    if (given.fail[name]) throw new Error(given.fail[name]);
    return JSON.parse(JSON.stringify(give() ?? null)) as T;
  };
  const rowsOf = (entity: string) => given.rows[entity] ?? [];
  const adapter = {
    module: 'shop',
    display: () => given.display,
    schema: (entity: string) => answer('schema', entity, () => given.schemas[entity]),
    query: (entity: string, request: Row) =>
      answer('query', [entity, request], () => {
        const [filter] = (request['filters'] ?? []) as {
          operator?: string;
          field?: string;
          data?: unknown[];
        }[];
        const items =
          filter?.operator === 'IN'
            ? rowsOf(entity).filter((row) => filter.data!.map(String).includes(String(row[filter.field!])))
            : rowsOf(entity);
        return { items, total: items.length };
      }),
    detail: (entity: string, id: string) =>
      answer('detail', [entity, id], () => rowsOf(entity).find((row) => String(row['id']) === id)),
    create: (entity: string, data: Row) => answer('create', [entity, data], () => ({ id: 'new', ...data })),
    update: (entity: string, id: string, data: Row) =>
      answer('update', [entity, id, data], () => ({ id, ...data })),
    delete: (entity: string, id: string) => answer('delete', [entity, id], () => undefined),
    schemaStore: {
      get: async (entity: string) => given.stored[entity] ?? null,
      set: async (entity: string, schema: unknown) => {
        on('store', [entity, JSON.parse(JSON.stringify(schema))]);
        given.stored[entity] = schema;
      },
    },
  };
  const entities = [
    {
      module: 'shop',
      entity: 'custom',
      schema: (base: { general: Row }) => ({ ...base, general: { ...base.general, label: 'Đơn riêng' } }),
      search: async (request: Row) => {
        on('search', request);
        return rowsOf('custom');
      },
      hooks: {
        beforeSave: ({ data, action }: { data: Row; action: string }) => ({ ...data, via: action }),
        afterSave: ({ result, id }: { result: Row; id?: string }) => on('afterSave', [id ?? null, result]),
      },
      listActions: [custom(on, 'list'), custom(on, 'secret', { permission: 'SECRET' }), custom(on, 'broken')],
      rowCommands: [custom(on, 'row', { visible: ({ row }: { row: Row }) => row['id'] !== '2' })],
      bulkActions: [custom(on, 'bulk')],
      detailActions: [custom(on, 'detail'), custom(on, 'never', { visible: () => false })],
    },
    {
      module: 'shop',
      entity: 'hidden',
      hiddenDefaults: ['create', 'import', 'export', 'detail', 'update', 'delete'],
    },
  ];
  return {
    adapter,
    entities,
    /** What the backend knows from now on. */
    set(next: Partial<Given>) {
      given = { ...given, ...next };
    },
  };
}
