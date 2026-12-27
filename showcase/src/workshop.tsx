// The sample behind the generic screens: a furniture workshop with orders and customers, kept in memory.
import { useMemo } from 'react';
import { SdNavigationProvider } from '@sdcorejs/react';
import {
  SdGenericProvider,
  SdGenericRoutes,
  type SdGenericAdapter,
  type SdGenericDisplay,
  type SdGenericEntityConfiguration,
  type SdGenericProperty,
  type SdGenericRecord,
  type SdGenericSchema,
} from '@sdcorejs/react/modules/generic';
import { SdPermissionProvider } from '@sdcorejs/react/modules/permission';
import { SdServicesProvider } from '@sdcorejs/react/services';

export interface WorkshopSettings {
  display: SdGenericDisplay;
  role: 'all' | 'view';
}
type Query = Parameters<SdGenericAdapter['query']>[1];
type Rule = NonNullable<Query['filters']>[number];

const customer: SdGenericProperty[] = [
  { key: 'id', label: 'Mã số', dataType: 'string', system: true },
  { key: 'name', label: 'Tên khách', dataType: 'string', validation: { required: true } },
  { key: 'phone', label: 'Điện thoại', dataType: 'string', format: 'phone' },
  { key: 'address', label: 'Địa chỉ', dataType: 'text' },
];
const order: SdGenericProperty[] = [
  { key: 'id', label: 'Mã số', dataType: 'string', system: true },
  { key: 'code', label: 'Số đơn', dataType: 'string', updatable: false, validation: { required: true } },
  {
    key: 'customer',
    label: 'Khách hàng',
    dataType: 'relation',
    validation: { required: true },
    relation: { entity: 'customer', displayField: 'name', searchFields: ['name', 'phone'] },
  },
  {
    key: 'status',
    label: 'Trạng thái',
    dataType: 'enum',
    defaultValue: 'new',
    enums: [
      { value: 'new', label: 'Mới nhận', color: 'info' },
      { value: 'making', label: 'Đang đóng', color: 'warning' },
      { value: 'done', label: 'Đã giao', color: 'success' },
      { value: 'cancelled', label: 'Đã hủy', color: 'secondary' },
    ],
  },
  { key: 'total', label: 'Tổng tiền', dataType: 'number', format: 'currency', validation: { min: 0 } },
  { key: 'due', label: 'Ngày giao', dataType: 'date' },
  { key: 'paid', label: 'Đã đặt cọc', dataType: 'boolean' },
  { key: 'note', label: 'Ghi chú', dataType: 'text' },
  { key: 'createdAt', label: 'Ngày nhận', dataType: 'datetime', system: true },
];
const customers = [
  'Trần Thu Hà',
  'Lê Minh Quân',
  'Quán cà phê Hiên Nhà',
  'Phạm Ngọc Anh',
  'Khách sạn Bến Xuân',
];
const goods = ['Bàn ăn gỗ sồi 6 ghế', 'Tủ áo bốn cánh', 'Kệ sách treo tường', 'Giường 1m8 có ngăn kéo', ''];
const statuses = ['new', 'making', 'done', 'making', 'cancelled'];

const schemaOf = (
  entity: string,
  label: string,
  properties: SdGenericProperty[],
  extra: Partial<SdGenericSchema> = {},
): SdGenericSchema => ({ version: 1, module: 'shop', entity, general: { label, properties }, ...extra });
const schemas: Record<string, SdGenericSchema> = {
  order: schemaOf('order', 'Đơn hàng', order, {
    list: {
      columns: [
        { key: 'code', width: 130 },
        { key: 'customer' },
        { key: 'status', width: 150 },
        { key: 'total', width: 160 },
        { key: 'due', width: 150 },
        { key: 'paid', visible: false },
        { key: 'createdAt', visible: false },
      ],
      externalFilters: [{ key: 'status' }, { key: 'due' }],
      orders: [{ field: 'code', direction: 'DESC' }],
      pageSize: 10,
      export: true,
    },
    detail: { title: 'Đơn ${code}' },
    update: { title: 'Sửa đơn ${code}' },
    import: { upsertKey: 'code' },
  }),
  customer: schemaOf('customer', 'Khách hàng', customer, { detail: { title: '${name}' } }),
};
const createTables = (): Record<string, SdGenericRecord[]> => ({
  customer: customers.map((name, index) => ({
    id: String(index + 1),
    name,
    phone: `09031260${index + 10}`,
    address: `${12 + index * 7} Nguyễn Trãi, Thanh Xuân, Hà Nội`,
  })),
  order: Array.from({ length: 23 }, (_, index) => ({
    id: String(index + 1),
    code: `DH-${1040 + index}`,
    customer: String((index % customers.length) + 1),
    status: statuses[index % statuses.length],
    total: 2_400_000 + ((index * 3_350_000) % 27_000_000),
    due: `2026-${index < 12 ? '12' : '11'}-${String(28 - (index % 12) * 2).padStart(2, '0')}`,
    paid: index % 3 !== 0,
    note: goods[index % goods.length],
    createdAt: `2026-11-${String(1 + index).padStart(2, '0')}T08:30:00+07:00`,
  })),
});

const plain = (value: unknown) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
const isEmpty = (value: unknown) => value === null || value === undefined || value === '';
const listOf = (data: unknown) => (Array.isArray(data) ? data : [data]).map(String);
const dayOf = (value: unknown) => String(value ?? '').slice(0, 10);

/** The part of a backend that the screens need here. */
function fits(row: SdGenericRecord, rule: Rule): boolean {
  const { field, operator, data, filters, logicOperator } = rule as {
    field?: string;
    operator?: string;
    data?: unknown;
    filters?: Rule[];
    logicOperator?: string;
  };
  if (field === undefined)
    return logicOperator === 'OR'
      ? (filters ?? []).some((next) => fits(row, next))
      : (filters ?? []).every((next) => fits(row, next));
  const value = row[field];
  const range = (data ?? {}) as { from?: unknown; to?: unknown };
  switch (operator) {
    case 'IN':
      return listOf(data).includes(String(value));
    case 'NOT_IN':
      return !listOf(data).includes(String(value));
    case 'CONTAIN':
      return plain(value).includes(plain(data));
    case 'NOT_CONTAIN':
      return !plain(value).includes(plain(data));
    case 'START_WITH':
      return plain(value).startsWith(plain(data));
    case 'END_WITH':
      return plain(value).endsWith(plain(data));
    case 'NULL':
      return isEmpty(value);
    case 'NOT_NULL':
      return !isEmpty(value);
    case 'NOT_EQUAL':
      return String(value) !== String(data);
    case 'GREATER_THAN':
      return Number(value) > Number(data);
    case 'GREATER_OR_EQUAL':
      return Number(value) >= Number(data);
    case 'LESS_THAN':
      return Number(value) < Number(data);
    case 'LESS_OR_EQUAL':
      return Number(value) <= Number(data);
    case 'BETWEEN':
      return (
        (isEmpty(range.from) || dayOf(value) >= dayOf(range.from)) &&
        (isEmpty(range.to) || dayOf(value) <= dayOf(range.to))
      );
    default:
      return /^\d{4}-/.test(String(value)) ? dayOf(value) === dayOf(data) : plain(value) === plain(data);
  }
}
const compare = (a: unknown, b: unknown) =>
  typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a ?? '').localeCompare(String(b ?? ''), 'vi');
const wait = () => new Promise((resolve) => setTimeout(resolve, 120));

function createWorkshop({ display, role }: WorkshopSettings, report: (text: string) => void) {
  const tables = createTables();
  const stored = new Map<string, SdGenericSchema>();
  const table = (entity: string) => tables[entity]!;
  const at = (entity: string, id: string) => {
    const index = table(entity).findIndex((row) => row['id'] === id);
    if (index < 0) throw new Error('Không tìm thấy bản ghi này. Có thể ai đó vừa xóa.');
    return index;
  };
  const nameOf = (row: SdGenericRecord) => String(row['code'] ?? row['name']);
  const adapter: SdGenericAdapter = {
    module: 'shop',
    display: () => display,
    async schema(entity) {
      const schema = schemas[entity];
      if (!schema) throw new Error(`Xưởng không có dữ liệu "${entity}".`);
      return structuredClone(schema);
    },
    schemaStore: {
      get: async (entity) => stored.get(entity) ?? null,
      set: async (entity, schema) => {
        stored.set(entity, schema);
      },
    },
    async query(entity, { pageNumber = 0, pageSize = 10, orders = [], filters = [] }) {
      await wait();
      const found = table(entity).filter((row) => filters.every((rule) => fits(row, rule)));
      const [first] = orders;
      if (first) {
        const way = first.direction === 'DESC' ? -1 : 1;
        found.sort((a, b) => way * compare(a[first.field], b[first.field]));
      }
      const from = pageNumber * pageSize;
      return { items: found.slice(from, from + pageSize), total: found.length };
    },
    async detail(entity, id) {
      await wait();
      return { ...table(entity)[at(entity, id)] };
    },
    async create(entity, data) {
      await wait();
      if (data['code'] && table(entity).some((row) => row['code'] === data['code']))
        throw new Error(`Số đơn ${String(data['code'])} đã có.`);
      const row = { ...data, id: String(Date.now()), createdAt: new Date().toISOString() };
      table(entity).unshift(row);
      report('Đã tạo: ' + nameOf(row));
      return row;
    },
    async update(entity, id, data) {
      await wait();
      const index = at(entity, id);
      const row = { ...table(entity)[index], ...data };
      table(entity)[index] = row;
      report('Đã lưu: ' + nameOf(row));
      return row;
    },
    async delete(entity, id) {
      await wait();
      const [row] = table(entity).splice(at(entity, id), 1);
      report('Đã xóa: ' + nameOf(row!));
    },
  };
  const entities: SdGenericEntityConfiguration[] = [
    {
      module: 'shop',
      entity: 'order',
      rowCommands: [
        {
          id: 'deliver',
          label: 'Đánh dấu đã giao',
          icon: 'local_shipping',
          visible: ({ row }) => role === 'all' && row?.['status'] === 'making',
          run: async ({ row, reload }) => {
            await adapter.update('order', String(row!['id']), { status: 'done' });
            reload();
          },
        },
      ],
    },
    { module: 'shop', entity: 'customer', hiddenDefaults: ['import', 'delete'] },
  ];
  const actions =
    role === 'view'
      ? ['LIST', 'DETAIL']
      : ['LIST', 'DETAIL', 'CREATE', 'UPDATE', 'DELETE', 'IMPORT', 'CONFIGURATION'];
  const codes = ['ORDER', 'CUSTOMER'].flatMap((name) =>
    actions.map((action) => `SHOP_${name}_C_GENERIC_${action}`),
  );
  return {
    configuration: { adapters: [adapter] },
    entities,
    permissions: { loadPermissions: async () => codes },
  };
}
const ignore = () => undefined;

/** The generic screens of the workshop, at an address that the page around them keeps. */
export function Workshop({
  url,
  go,
  createHref,
  settings: { display, role },
  report = ignore,
}: {
  url: string;
  go: (url: string, options: { replace?: boolean }) => void;
  createHref?: (url: string) => string;
  settings: WorkshopSettings;
  report?: (text: string) => void;
}) {
  const workshop = useMemo(() => createWorkshop({ display, role }, report), [display, role, report]);
  return (
    <SdServicesProvider>
      <SdPermissionProvider key={role} configuration={workshop.permissions}>
        <SdNavigationProvider url={url} onNavigate={go} createHref={createHref}>
          <SdGenericProvider configuration={workshop.configuration} entities={workshop.entities}>
            <SdGenericRoutes />
          </SdGenericProvider>
        </SdNavigationProvider>
      </SdPermissionProvider>
    </SdServicesProvider>
  );
}
