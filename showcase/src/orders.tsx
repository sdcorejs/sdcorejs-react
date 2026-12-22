import { useMemo, useRef, useState } from 'react';
import {
  SdServicesProvider,
  SdTable,
  sdTableQueryParams,
  useSdNotify,
  type SdTableOption,
  type SdTableRef,
} from '@sdcorejs/react';
import { Playground, Toggle } from './ui';

const customers = ['Nguyễn Hà', 'Trần Sơn', 'An Bình', 'Mai Chi', 'Lê Quang Vinh', 'Phạm Thu Trang'];
const cities = ['Hà Nội', 'Huế', 'Đà Nẵng', 'Cần Thơ'];
const states = [
  { id: 'new', name: 'Mới' },
  { id: 'packing', name: 'Đang gói' },
  { id: 'sent', name: 'Đã gửi' },
];
const orders = Array.from({ length: 24 }, (_, index) => {
  const quantity = (index % 5) + 1;
  const price = 120_000 + index * 35_000;
  return {
    id: index + 1,
    code: 'DH-' + String(1001 + index),
    customer: customers[index % customers.length]!,
    city: cities[index % cities.length]!,
    status: states[index % states.length]!.id,
    created: `2026-${String((index % 12) + 1).padStart(2, '0')}-${String((index % 27) + 1).padStart(2, '0')}`,
    quantity,
    price,
    total: quantity * price,
    note:
      index % 3
        ? 'Giao giờ hành chính'
        : 'Gọi trước khi giao 30 phút, để hàng ở quầy lễ tân tầng 1 nếu không có người nhận',
  };
});
type Order = (typeof orders)[number];

function Orders({ bar, group, multiple }: { bar: boolean; group: boolean; multiple: boolean }) {
  const notify = useSdNotify();
  const table = useRef<SdTableRef<Order>>(null);
  const option = useMemo<SdTableOption<Order>>(
    () => ({
      type: 'local',
      key: 'showcase-orders',
      rowKey: 'id',
      items: () => orders,
      config: { visible: true, resizable: true },
      index: { enabled: true },
      filler: { enabled: true },
      sort: { enable: true },
      paginate: { pageSize: 5, pages: [5, 10, 20] },
      filter: {
        key: 'showcase-orders',
        mode: bar ? 'query-bar' : 'search-bar',
        hideInlineFilter: true,
        search: {
          containFields: ['code', 'customer'],
          placeholder: 'Mã đơn, khách hàng',
          filters: [
            { field: 'city', title: 'Thành phố', type: 'string' },
            { field: 'note', title: 'Ghi chú', type: 'string', invisible: true },
          ],
        },
      },
      columns: [
        { field: 'code', type: 'string', title: 'Mã đơn', width: '110px', fixed: true, sortable: true },
        { field: 'customer', type: 'string', title: 'Khách hàng', width: '160px', sortable: true },
        ...(group
          ? [
              {
                type: 'children' as const,
                field: 'value',
                title: 'Giá trị đơn',
                children: [
                  { field: 'quantity' as const, type: 'number' as const, title: 'Số lượng', width: '90px' },
                  { field: 'price' as const, type: 'number' as const, title: 'Đơn giá', width: '110px' },
                  {
                    field: 'total' as const,
                    type: 'number' as const,
                    title: 'Thành tiền',
                    width: '130px',
                    sortable: true,
                  },
                ],
              },
            ]
          : [{ field: 'total' as const, type: 'number' as const, title: 'Thành tiền', width: '130px' }]),
        {
          field: 'status',
          type: 'values',
          title: 'Trạng thái',
          width: '120px',
          option: { items: states, valueField: 'id', displayField: 'name' },
        },
        {
          field: 'note',
          type: 'string',
          title: 'Ghi chú',
          width: '200px',
          cell: { truncate: { enable: true } },
        },
        { field: 'created', type: 'date', title: 'Ngày tạo', width: '120px', invisible: true },
        { field: 'city', type: 'string', title: 'Thành phố', width: '120px', invisible: true },
      ],
      expand: {
        multiple,
        onExpand: (order) => new Promise((done) => setTimeout(() => done(order.quantity), 400)),
        templateRef: ({ item, data }) => (
          <dl className="order-details">
            <div>
              <dt>Địa chỉ giao</dt>
              <dd>{item.city}</dd>
            </div>
            <div>
              <dt>Số kiện</dt>
              <dd>{String(data)}</dd>
            </div>
            <div>
              <dt>Ghi chú</dt>
              <dd>{item.note}</dd>
            </div>
          </dl>
        ),
      },
      commands: [
        { title: 'Sửa', icon: 'edit', click: (order) => notify.info('Sửa ' + order.code) },
        {
          title: 'Thao tác khác',
          children: [
            { title: 'In phiếu', icon: 'print', click: (order) => notify.info('In ' + order.code) },
            {
              title: 'Huỷ đơn',
              icon: 'delete',
              color: 'error',
              disabled: (order) => order.status === 'sent',
              click: (order) => notify.warning('Huỷ ' + order.code),
            },
          ],
        },
      ],
      mobile: { rowLabel: (order) => order.code },
    }),
    [bar, group, multiple, notify],
  );
  return <SdTable ref={table} option={option} autoId="orders" syncQueryParams />;
}

const link = new URLSearchParams(
  sdTableQueryParams('orders', { sort: { field: 'total', direction: 'desc' }, pageSize: 10 }),
).toString();
const code = `import { SdTable, type SdTableOption } from '@sdcorejs/react/components/table';

const option: SdTableOption<Order> = {
  type: 'local', key: 'orders', rowKey: 'id', items: () => orders,
  // Nút Thiết lập dưới bảng, và kéo cạnh tiêu đề để đổi độ rộng cột.
  config: { visible: true, resizable: true },
  index: { enabled: true },
  filler: { enabled: true },
  filter: { key: 'orders', cacheable: true },
  columns: [
    { field: 'code', type: 'string', title: 'Mã đơn', width: '110px', fixed: true },
    { type: 'children', field: 'value', title: 'Giá trị đơn', children: [
      { field: 'quantity', type: 'number', title: 'Số lượng', width: '90px' },
      { field: 'total', type: 'number', title: 'Thành tiền', width: '130px' },
    ] },
    { field: 'note', type: 'string', title: 'Ghi chú', width: '200px', cell: { truncate: { enable: true } } },
    { field: 'city', type: 'string', title: 'Thành phố', invisible: true },
  ],
  expand: {
    onExpand: (order) => loadLines(order.id),
    templateRef: ({ data }) => <OrderLines lines={data as Line[]} />,
  },
  commands: [
    { title: 'Sửa', icon: 'edit', click: edit },
    { title: 'Thao tác khác', children: [
      { title: 'In phiếu', icon: 'print', click: print },
      { title: 'Huỷ đơn', icon: 'delete', color: 'error', click: cancel },
    ] },
  ],
};

export const Orders = () => <SdTable option={option} autoId="orders" syncQueryParams />;`;

/** Everything a user can change on the table itself. */
export function OrdersDemo() {
  const [bar, setBar] = useState(false);
  const [group, setGroup] = useState(true);
  const [multiple, setMultiple] = useState(false);
  return (
    <>
      <h2>Thiết lập cột, nhóm cột và menu thao tác</h2>
      <p className="note">
        Nút Thiết lập dưới bảng cho người dùng ẩn, hiện, xếp và đổi tên cột. Thiết lập được giữ trong trình
        duyệt theo <code>option.key</code>. Bộ lọc, sắp xếp và trang nằm trên địa chỉ, ví dụ{' '}
        <a href={'?' + link + '#table'}>mở bảng xếp theo thành tiền</a>.
      </p>
      <Playground
        label="Thử bảng đơn hàng"
        code={code}
        onReset={() => {
          setBar(false);
          setGroup(true);
          setMultiple(false);
        }}
        controls={
          <>
            <Toggle label="Thanh bộ lọc" value={bar} set={setBar} />
            <Toggle label="Nhóm cột" value={group} set={setGroup} />
            <Toggle label="Mở nhiều dòng" value={multiple} set={setMultiple} />
          </>
        }
      >
        <div className="data-demo data-demo--table">
          <SdServicesProvider>
            <Orders bar={bar} group={group} multiple={multiple} />
          </SdServicesProvider>
        </div>
      </Playground>
    </>
  );
}
