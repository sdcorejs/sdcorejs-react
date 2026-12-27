import { useMemo, useRef, useState } from 'react';
import { SdServicesProvider, SdTable, type SdTableOption } from '@sdcorejs/react';
import { SdViewTabs, type SdViewTab, type SdViewTabsRef } from '@sdcorejs/react/components/view-tabs';
import type { SdQuery } from '@sdcorejs/react/components/query-bar';
import { SdSelect } from '@sdcorejs/react/forms/select';
import { Choice, Playground, Reference, Toggle } from './ui';

const statuses = [
  { id: 'pending', name: 'Chờ xử lý' },
  { id: 'shipping', name: 'Đang giao' },
  { id: 'done', name: 'Hoàn tất' },
  { id: 'returned', name: 'Trả hàng' },
];
const channels = ['Cửa hàng', 'Website', 'Điện thoại'].map((name) => ({ id: name, name }));
const orders = Array.from({ length: 57 }, (_, index) => ({
  id: 'DH-' + (3001 + index),
  customer: ['Nguyễn Hà', 'Trần Sơn', 'Mai Chi', 'Lê Quang Vinh', 'Đỗ Hoài Nam'][index % 5]!,
  status: statuses[(index * 5 + (index % 3)) % 4]!.id,
  channel: channels[(index * 7) % 3]!.id,
  total: 180_000 + ((index * 37) % 50) * 25_000,
}));
type Order = (typeof orders)[number];
type Pick = { status: string[]; channel: string[] };

const toQuery = ({ status, channel }: Pick): SdQuery<Order> => ({
  filters: [
    { field: 'status', operator: 'IN', data: status },
    { field: 'channel', operator: 'IN', data: channel },
  ],
});
/** The query of this page has two filters at most, so it turns back into the two fields. */
const toPick = ({ filters }: SdQuery<Order>): Pick => {
  const of = (field: string) => {
    const found = filters.find((filter) => 'field' in filter && filter.field === field);
    return found && 'data' in found && Array.isArray(found.data) ? (found.data as string[]) : [];
  };
  return { status: of('status'), channel: of('channel') };
};
const select = ({ status, channel }: Pick) =>
  orders.filter(
    (order) =>
      (!status.length || status.includes(order.status)) &&
      (!channel.length || channel.includes(order.channel)),
  );
const view = (id: string, label: string, pick: Partial<Pick>, isDefault?: boolean): SdViewTab<Order> => ({
  id,
  label,
  scope: 'system',
  default: isDefault,
  query: toQuery({ status: [], channel: [], ...pick }),
});
const views = [
  view('pending', 'Chờ xử lý', { status: ['pending'] }, true),
  view('shipping', 'Đang giao', { status: ['shipping'] }),
  view('done', 'Hoàn tất', { status: ['done'] }),
  view('all', 'Tất cả', {}),
];
const count = async ({ query }: SdViewTab<Order>, signal: AbortSignal) => {
  await new Promise((resolve) => setTimeout(resolve, 500));
  signal.throwIfAborted();
  return select(toPick(query)).length;
};
const shareScopes = [{ id: 'kho', label: 'Cả kho Long Biên' }];
const nothing: Pick = { status: [], channel: [] };

function OrderViews() {
  const tabs = useRef<SdViewTabsRef>(null);
  const [appearance, setAppearance] = useState<'underline' | 'pill'>('underline');
  const [density, setDensity] = useState<'default' | 'compact'>('default');
  const [narrow, setNarrow] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [pick, setPick] = useState(nothing);
  const [message, report] = useState('');
  const [tab, setTab] = useState<string | null>(null);
  const query = useMemo(() => toQuery(pick), [pick]);
  const option = useMemo<SdTableOption<Order>>(
    () => ({
      type: 'local',
      rowKey: 'id',
      items: () => select(pick),
      paginate: { pageSize: 5, pages: [5, 10] },
      columns: [
        { field: 'id', type: 'string', title: 'Mã đơn', width: '110px' },
        { field: 'customer', type: 'string', title: 'Khách hàng' },
        {
          field: 'status',
          type: 'values',
          title: 'Trạng thái',
          option: { items: statuses, valueField: 'id', displayField: 'name' },
        },
        { field: 'channel', type: 'string', title: 'Kênh' },
        { field: 'total', type: 'number', title: 'Giá trị' },
      ],
    }),
    [pick],
  );
  return (
    <Playground
      wide
      code={`<SdViewTabs
  ref={tabs}
  autoId="orders"
  ariaLabel="Danh sách đơn hàng"
  storeKey="orders"
  appearance="${appearance}"
  density="${density}"
  controls="orders-panel"
  views={views}
  current={query}
  count={(view, signal) => api.count(view.query, signal)}
  shareScopes={[{ id: 'kho', label: 'Cả kho Long Biên' }]}
  selectedId={open}
  onSelectedIdChange={setOpen}
  onSdChange={(view) => applyFilters(view.query)}
/>`}
      feedback={message}
      onReset={() => {
        setAppearance('underline');
        setDensity('default');
        setNarrow(false);
        setOpen('pending');
        report('');
      }}
      controls={
        <>
          <Choice
            label="Kiểu"
            values={['underline', 'pill'] as const}
            value={appearance}
            set={setAppearance}
          />
          <Choice label="Mật độ" values={['default', 'compact'] as const} value={density} set={setDensity} />
          <Toggle label="Chỗ hẹp" value={narrow} set={setNarrow} />
        </>
      }
    >
      <div className="demo-stack" style={{ maxWidth: narrow ? 420 : undefined }}>
        <SdViewTabs<Order>
          ref={(value) => {
            tabs.current = value;
            setTab(value?.selectedTabElementId ?? null);
          }}
          autoId="orders"
          ariaLabel="Danh sách đơn hàng"
          storeKey="showcase-orders"
          appearance={appearance}
          density={density}
          controls="orders-panel"
          views={views}
          current={query}
          count={count}
          shareScopes={shareScopes}
          selectedId={open}
          onSelectedIdChange={setOpen}
          onSdChange={(next) => {
            setPick(toPick(next.query));
            report('onSdChange: ' + next.label);
          }}
          onSaved={(saved) => report('Đã lưu: ' + saved.label)}
          onRemoved={() => report('Đã xóa một danh sách')}
        />
        <div id="orders-panel" role="tabpanel" aria-labelledby={tab ?? undefined} className="demo-stack">
          <div style={{ maxWidth: 280 }}>
            <SdSelect
              label="Trạng thái"
              multiple
              hideInlineError
              items={statuses}
              valueField="id"
              displayField="name"
              model={pick.status}
              onModelChange={(status) => setPick({ ...pick, status: (status as string[] | null) ?? [] })}
            />
          </div>
          <SdTable option={option} />
        </div>
      </div>
    </Playground>
  );
}
export function ViewTabsPage() {
  return (
    <SdServicesProvider>
      <OrderViews />
      <Reference name="SdViewTabs" path="components/view-tabs">
        <h2>Ghi chú</h2>
        <ul>
          <li>
            Thanh này không tự lọc. <code>onSdChange</code> đưa danh sách vừa mở, ứng dụng áp bộ lọc của nó
            vào bảng.
          </li>
          <li>
            Khi bộ lọc của bảng khác với danh sách đang mở, người dùng có thể lưu lại. Danh sách riêng nằm
            trong trình duyệt, hoặc ở máy chủ nếu bạn viết <code>store</code>.
          </li>
          <li>Bàn phím: mũi tên để đi, Enter để mở, F2 để đổi tên, Delete để xóa.</li>
        </ul>
      </Reference>
    </SdServicesProvider>
  );
}
