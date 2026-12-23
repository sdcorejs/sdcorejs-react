import { useMemo, useState } from 'react';
import {
  SD_TABLE_CONFIGURATION,
  SdServicesProvider,
  SdTable,
  useSdNotify,
  type SdTableFilterRequest,
  type SdTableOption,
} from '@sdcorejs/react';
import { Playground, Toggle } from './ui';

const areas = ['Ba Đình', 'Cầu Giấy', 'Hoàn Kiếm', 'Long Biên', 'Tây Hồ'];
const drivers = ['Nguyễn Hà', 'Trần Sơn', 'Mai Chi', 'Lê Quang Vinh'];
const states = [
  { id: 'waiting', name: 'Chờ lấy', color: 'secondary' as const },
  { id: 'moving', name: 'Đang giao', color: 'info' as const },
  { id: 'done', name: 'Đã giao', color: 'success' as const },
  { id: 'late', name: 'Trễ hẹn', color: 'warning' as const },
];
const deliveries = Array.from({ length: 64 }, (_, index) => ({
  id: 'GH-' + (2401 + index),
  receiver: ['Công ty An Bình', 'Cửa hàng Thu Trang', 'Nhà sách Hải Âu', 'Quán Góc Phố'][index % 4]!,
  area: areas[(index * 3) % areas.length]!,
  driver: drivers[index % drivers.length]!,
  state: states[(index * 7) % states.length]!.id,
  due: `2026-12-${String((index % 27) + 1).padStart(2, '0')}T${String(8 + (index % 10)).padStart(2, '0')}:30:00`,
  weight: 2 + ((index * 13) % 40) / 2,
  fee: 25_000 + ((index * 17) % 23) * 5_000,
}));
type Delivery = (typeof deliveries)[number];
const tint = 'color-mix(in srgb, var(--sd-warning-light) 45%, var(--sd-surface))';

/** Stands in for a server: filters, sorts and cuts a page, after a while. */
async function search(request: SdTableFilterRequest<Delivery>, wait: number) {
  await new Promise((done) => setTimeout(done, wait));
  const term = request.search?.term.toLocaleLowerCase('vi') ?? '';
  const { state, area } = request.rawColumnFilter as { state?: string[]; area?: string[] };
  const { orderBy, orderDirection, pageNumber, pageSize } = request;
  const found = deliveries.filter(
    (item) =>
      (item.id + ' ' + item.receiver).toLocaleLowerCase('vi').includes(term) &&
      (!state?.length || state.includes(item.state)) &&
      (!area?.length || area.includes(item.area)),
  );
  if (orderBy) {
    const sign = orderDirection === 'DESC' ? -1 : 1;
    const field = orderBy as keyof Delivery;
    found.sort((a, b) => (a[field] < b[field] ? -sign : a[field] > b[field] ? sign : 0));
  }
  return { items: found.slice(pageNumber * pageSize, (pageNumber + 1) * pageSize), total: found.length };
}

function Deliveries({ slow, fixed, auto }: { slow: boolean; fixed: boolean; auto: boolean }) {
  const notify = useSdNotify();
  const option = useMemo<SdTableOption<Delivery>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items: (request) => search(request, slow ? 1500 : 120),
      reload: { visible: true },
      export: { visible: 'ALL', fileName: 'Phiếu giao hàng', maxItemsPerRequest: 20 },
      style: {
        maxHeight: fixed ? '360px' : undefined,
        rowCss: (item) => (item.state === 'late' ? { background: tint } : undefined),
      },
      config: { visible: true },
      sort: { enable: true },
      paginate: { pageSize: 10, pages: [10, 20, 50] },
      filter: { hideInlineFilter: true, search: { placeholder: 'Mã phiếu, nơi nhận' }, mode: 'query-bar' },
      selector: {
        visible: true,
        actions: [
          { title: 'Giao cho tài xế', click: (items) => notify.info('Đã chọn ' + items.length + ' phiếu') },
        ],
      },
      columns: [
        {
          field: 'id',
          type: 'string',
          title: 'Mã phiếu',
          width: '120px',
          fixed: true,
          sortable: true,
          filter: { disabled: true },
        },
        {
          field: 'receiver',
          type: 'string',
          title: 'Nơi nhận',
          width: '180px',
          filter: { disabled: true },
        },
        {
          field: 'state',
          type: 'values',
          title: 'Trạng thái',
          width: '130px',
          option: { items: states, valueField: 'id', displayField: 'name', selection: 'MULTIPLE' },
          useBadge: (value) => ({ color: states.find((state) => state.id === value)?.color }),
        },
        {
          field: 'area',
          type: 'values',
          title: 'Khu vực',
          width: '120px',
          option: {
            items: areas.map((name) => ({ name })),
            valueField: 'name',
            displayField: 'name',
            selection: 'MULTIPLE',
          },
        },
        { field: 'driver', type: 'string', title: 'Tài xế', width: '150px', filter: { disabled: true } },
        {
          field: 'due',
          type: 'datetime',
          title: 'Hẹn giao',
          width: '170px',
          sortable: true,
          filter: { disabled: true },
        },
        {
          field: 'weight',
          type: 'number',
          title: 'Khối lượng (kg)',
          width: '140px',
          filter: { disabled: true },
        },
        {
          field: 'fee',
          type: 'number',
          title: 'Phí giao',
          width: '190px',
          sortable: true,
          filter: { disabled: true },
          export: { description: 'Chưa gồm VAT' },
          footer: ({ items }) => (
            <span>Trang này: {items.reduce((sum, item) => sum + item.fee, 0).toLocaleString('vi')}</span>
          ),
        },
      ],
      commands: [
        { title: 'Gọi tài xế', icon: 'phone', click: (item) => notify.info('Gọi ' + item.driver) },
        {
          title: 'Phiếu giao',
          children: [
            { title: 'In phiếu', icon: 'print', click: (item) => notify.info('In ' + item.id) },
            {
              title: 'Huỷ phiếu',
              icon: 'delete',
              color: 'error',
              disabled: (item) => item.state === 'done',
              click: (item) => notify.warning('Huỷ ' + item.id),
            },
          ],
        },
      ],
      mobile: {
        rowLabel: (item) => item.id,
        template: auto
          ? undefined
          : {
              data: (item) => ({
                title: 'receiver',
                subtitle: { text: item.id + ' · ' + item.driver },
                badge: 'state',
                highlight: 'fee',
                fields: ['due', 'area', 'weight'],
              }),
            },
      },
    }),
    [slow, fixed, auto, notify],
  );
  return <SdTable option={option} autoId="deliveries" />;
}

const code = `import { SdTable, type SdTableOption } from '@sdcorejs/react/components/table';

const option: SdTableOption<Delivery> = {
  type: 'server', rowKey: 'id', items: (request) => search(request),
  // Nút Tải lại dưới bảng. Trên điện thoại thì kéo danh sách xuống.
  reload: { visible: true },
  // Mọi dòng qua bộ lọc, đọc 1000 dòng một lần. Excel cần gói exceljs.
  export: { visible: 'ALL', fileName: 'Phiếu giao hàng', max: 50_000 },
  // Dòng cũ ở lại khi đọc trang mới. Quá 300 ms mới hiện thanh báo.
  loading: { showDelay: 300 },
  style: {
    maxHeight: '360px',
    rowCss: (item) => (item.state === 'late' ? { background: 'var(--sd-warning-light)' } : undefined),
  },
  columns: [
    { field: 'id', type: 'string', title: 'Mã phiếu' },
    { field: 'fee', type: 'number', title: 'Phí giao', footer: ({ items }) => <PageFee items={items} /> },
  ],
  mobile: {
    template: {
      data: (item) => ({ title: 'receiver', badge: 'state', highlight: 'fee', fields: ['due', 'area'] }),
    },
  },
};

export const Deliveries = () => <SdTable option={option} autoId="deliveries" />;`;

/** Files, reading and the layout of a phone. */
export function DeliveriesDemo() {
  const [slow, setSlow] = useState(false);
  const [fixed, setFixed] = useState(false);
  const [auto, setAuto] = useState(false);
  return (
    <>
      <h2>Xuất file, tải lại và thẻ trên điện thoại</h2>
      <p className="note">
        File có mọi dòng qua bộ lọc, không chỉ trang đang xem. Trên màn hình hẹp, mỗi dòng thành một thẻ, bộ
        lọc và công cụ mở từ mép dưới.
      </p>
      <Playground
        label="Thử bảng giao hàng"
        code={code}
        onReset={() => {
          setSlow(false);
          setFixed(false);
          setAuto(false);
        }}
        controls={
          <>
            <Toggle label="Máy chủ chậm" value={slow} set={setSlow} />
            <Toggle label="Chiều cao cố định" value={fixed} set={setFixed} />
            <Toggle label="Thẻ dựng từ cột" value={auto} set={setAuto} />
          </>
        }
      >
        <div className="data-demo data-demo--table">
          <SdServicesProvider>
            <SD_TABLE_CONFIGURATION value={{ mobile: { autoTemplate: true } }}>
              <Deliveries slow={slow} fixed={fixed} auto={auto} />
            </SD_TABLE_CONFIGURATION>
          </SdServicesProvider>
        </div>
      </Playground>
    </>
  );
}
