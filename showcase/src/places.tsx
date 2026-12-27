// The history of an order, the people of the workshop, and its vehicles on a map that is drawn here.
import { useMemo, useState } from 'react';
import {
  SdMapPanel,
  type SdMapPanelAdapter,
  type SdMapPanelItem,
} from '@sdcorejs/react/components/map-panel';
import { SdOrgChart, type SdOrgChartItem } from '@sdcorejs/react/components/org-chart';
import { SdTimeline, type SdTimelineItem, type SdTimelineOption } from '@sdcorejs/react/components/timeline';
import { Choice, Playground, Reference, Toggle } from './ui';

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const DAY = 24 * 60;

// The timeline.

const history = (): SdTimelineItem[] => [
  {
    ...{ id: 'h1', at: ago(4), actor: { name: 'Trần Thu Hà' }, source: 'Web' },
    content: { layout: 'comment', data: { text: 'Khách muốn nhận vào buổi chiều, sau 14 giờ.' } },
  },
  {
    ...{ id: 'h2', at: ago(52), actor: { name: 'Nguyễn Văn Sơn' }, source: 'Ứng dụng' },
    content: {
      layout: 'change',
      data: {
        title: 'đã sửa đơn',
        changes: [
          { label: 'Ngày giao', from: '24/12/2026', to: '26/12/2026' },
          { label: 'Tổng tiền', from: 12_400_000, to: 13_150_000 },
          {
            label: 'Trạng thái',
            from: { badge: { title: 'Mới nhận', color: 'info' } },
            to: { badge: { title: 'Đang đóng', color: 'warning' } },
          },
          { label: 'Ghi chú', from: null, to: 'Gỗ sồi, sơn mờ' },
        ],
      },
    },
  },
  {
    ...{ id: 'h3', at: ago(DAY + 95), icon: 'payments', color: 'success' },
    content: { layout: 'event', data: { title: 'Khách đã đặt cọc 5.000.000 đ', note: 'Chuyển khoản' } },
  },
  {
    ...{ id: 'h4', at: ago(DAY * 3), icon: 'add', color: 'primary' },
    content: { layout: 'event', data: { title: 'Đơn được tạo từ trang web' } },
  },
];
const older = (page: number): SdTimelineItem[] =>
  Array.from({ length: 4 }, (_, index) => ({
    ...{ id: `o${page}-${index}`, at: ago(DAY * (4 + page * 4 + index)), actor: { name: 'Lê Minh Đức' } },
    content: { layout: 'comment', data: { text: `Trao đổi số ${page * 4 + index + 1} với khách.` } },
  }));
const timelineSources = ['items', 'pages'] as const;

export function TimelinePage() {
  const [source, setSource] = useState<(typeof timelineSources)[number]>('items');
  const [items] = useState(history);
  const [small, setSmall] = useState(false);
  const [flat, setFlat] = useState(false);
  const option = useMemo<SdTimelineOption>(
    () => ({
      dataSource: {
        onLoad: async ({ cursor }) => {
          await new Promise((done) => setTimeout(done, 400));
          const page = Number(cursor ?? 0);
          return { items: page ? older(page - 1) : items, nextCursor: page < 3 ? String(page + 1) : null };
        },
      },
    }),
    [items],
  );
  return (
    <>
      <Playground
        code={`<SdTimeline
  ${source === 'items' ? 'items={history}' : 'option={option}'}${small ? '\n  size="sm"' : ''}${flat ? '\n  groupBy="none"' : ''}
/>`}
        onReset={() => {
          setSource('items');
          setSmall(false);
          setFlat(false);
        }}
        controls={
          <>
            <Choice
              label="Dữ liệu"
              labels={{ items: 'Có sẵn', pages: 'Nạp từng trang' }}
              values={timelineSources}
              value={source}
              set={setSource}
            />
            <Toggle label="Cỡ nhỏ" value={small} set={setSmall} />
            <Toggle label="Không chia theo ngày" value={flat} set={setFlat} />
          </>
        }
      >
        <div className="timeline-frame">
          <SdTimeline
            key={source}
            autoId="order"
            headingLevel={2}
            size={small ? 'sm' : 'md'}
            groupBy={flat ? 'none' : 'day'}
            {...(source === 'items' ? { items } : { option })}
          />
        </div>
      </Playground>
      <Reference name="SdTimeline" path="components/timeline" />
    </>
  );
}

// The org chart.

const staff: SdOrgChartItem[] = [
  {
    ...{ id: 'gd', title: 'Hoàng Lan Phương', description: 'Giám đốc', color: '#4f6bed' },
    children: [
      {
        ...{ id: 'x', title: 'Nguyễn Văn Sơn', description: 'Quản đốc xưởng', color: '#2e9e6b' },
        children: [
          { id: 'x1', title: 'Phạm Minh Đức', description: 'Tổ mộc · 8 người' },
          { id: 'x2', title: 'Lê Thị Hạnh', description: 'Tổ sơn · 4 người' },
        ],
      },
      {
        ...{ id: 'k', title: 'Trần Thu Hà', description: 'Kinh doanh', color: '#d98324' },
        children: [{ id: 'k1', title: 'Lê Minh Quân', description: 'Cửa hàng Cầu Giấy' }],
      },
      { id: 'c', title: 'Đỗ Ngọc Anh', description: 'Kế toán', color: '#8a63d2' },
    ],
  },
];

export function OrgChartPage() {
  const [collapsible, setCollapsible] = useState(true);
  const [message, report] = useState('');
  return (
    <>
      <Playground
        wide
        code={`<SdOrgChart items={staff} ariaLabel="Nhân sự của xưởng"${collapsible ? '' : ' collapsible={false}'} />`}
        feedback={message}
        onReset={() => {
          setCollapsible(true);
          report('');
        }}
        controls={<Toggle label="Thu gọn được" value={collapsible} set={setCollapsible} />}
      >
        <SdOrgChart
          autoId="staff"
          ariaLabel="Nhân sự của xưởng"
          items={staff}
          collapsible={collapsible}
          onToggle={({ item, expanded }) => report(`${expanded ? 'Mở' : 'Thu gọn'} ${item.title}`)}
        />
      </Playground>
      <Reference name="SdOrgChart" path="components/org-chart" />
    </>
  );
}

// The map panel. A real application mounts Google Maps, MapLibre or Leaflet here.

const SVG = 'http://www.w3.org/2000/svg';
const node = (name: string, attributes: Record<string, string | number>) => {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
};
const BOX = { west: 105.76, east: 105.9, north: 21.08, south: 20.95 };
const place = ({ lat, lng }: { lat: number; lng: number }) => ({
  x: ((lng - BOX.west) / (BOX.east - BOX.west)) * 100,
  y: ((BOX.north - lat) / (BOX.north - BOX.south)) * 100,
});
/** Streets, the river and a few buttons: enough to show what the panel asks an adapter for. */
const sketch: SdMapPanelAdapter = {
  async mount(host, context) {
    const root = document.createElement('div');
    root.className = 'sketch-map';
    const streets = node('svg', {
      viewBox: '0 0 100 100',
      preserveAspectRatio: 'none',
      'aria-hidden': 'true',
    });
    streets.append(
      node('path', { class: 'river', d: 'M62 0 C60 22 82 34 78 56 S88 84 100 92' }),
      ...['M0 30 L100 46', 'M0 66 L100 60', 'M22 0 L34 100', 'M50 0 L46 100', 'M0 92 L64 8'].map((d) =>
        node('path', { class: 'street', d }),
      ),
    );
    const markers = document.createElement('div');
    root.append(streets, markers);
    host.append(root);
    const mark = (id: string | null) => {
      for (const marker of markers.querySelectorAll<HTMLElement>('button'))
        marker.toggleAttribute('data-active', marker.dataset.id === id);
    };
    return {
      setItems(items) {
        markers.replaceChildren(
          ...items.map(({ id, title, label, color, stale, position }) => {
            const marker = document.createElement('button');
            const { x, y } = place(position);
            marker.type = 'button';
            marker.textContent = label ?? '';
            marker.setAttribute('aria-label', title);
            marker.style.insetInlineStart = x + '%';
            marker.style.insetBlockStart = y + '%';
            marker.dataset.id = id;
            marker.dataset.color = color ?? 'primary';
            marker.toggleAttribute('data-stale', stale);
            marker.addEventListener('click', () => context.select(id));
            return marker;
          }),
        );
      },
      highlight: mark,
      focus: mark,
      fitBounds() {},
      destroy: () => root.remove(),
    };
  },
};
const broken: SdMapPanelAdapter = { mount: () => Promise.reject(new Error('offline')) };

interface Stop {
  driver: string;
  order: string;
}
const layers = [
  { id: 'busy', label: 'Đang giao', color: 'primary' },
  { id: 'free', label: 'Đang rảnh', color: 'success' },
] as const;
const cars = (): SdMapPanelItem<Stop>[] => [
  {
    ...{ id: 'v1', title: '29C-118.42', subtitle: 'Hoàng Mai', label: '1', layer: 'busy', color: 'primary' },
    ...{ position: { lat: 20.982, lng: 105.862 }, updatedAt: ago(1) },
    data: { driver: 'Bùi Văn Long', order: 'DH-1041' },
  },
  {
    ...{ id: 'v2', title: '29C-207.15', subtitle: 'Cầu Giấy', label: '2', layer: 'busy', color: 'primary' },
    ...{ position: { lat: 21.034, lng: 105.795 }, updatedAt: ago(26) },
    data: { driver: 'Vũ Đình Nam', order: 'DH-1042' },
  },
  {
    ...{ id: 'v3', title: '30H-551.09', subtitle: 'Long Biên', label: '3', layer: 'free', color: 'success' },
    ...{ position: { lat: 21.046, lng: 105.883 }, updatedAt: ago(3) },
    data: { driver: 'Ngô Quang Huy', order: '' },
  },
  {
    ...{
      id: 'v4',
      title: '29H-902.77',
      subtitle: 'Chưa có vị trí',
      label: '4',
      layer: 'free',
      color: 'success',
    },
    ...{ position: null, data: { driver: 'Đặng Thị Mai', order: '' } },
  },
];
const maps = ['ready', 'broken', 'none'] as const;

export function MapPanelPage() {
  const [items] = useState(cars);
  const [map, setMap] = useState<(typeof maps)[number]>('ready');
  const [compact, setCompact] = useState(false);
  const [message, report] = useState('Chưa chọn xe nào');
  return (
    <>
      <Playground
        wide
        code={`<SdMapPanel
  items={vehicles}
  layers={layers}
  adapter={adapter}${map === 'none' ? '\n  mapState="disabled"' : ''}${compact ? '\n  density="compact"' : ''}
  staleAfter={15 * 60_000}
  renderDetail={({ item }) => <Driver of={item.data} />}
/>`}
        feedback={message}
        onReset={() => {
          setMap('ready');
          setCompact(false);
          report('Chưa chọn xe nào');
        }}
        controls={
          <>
            <Choice
              label="Bản đồ"
              labels={{ ready: 'Có', broken: 'Bị lỗi', none: 'Tắt' }}
              values={maps}
              value={map}
              set={setMap}
            />
            <Toggle label="Danh sách gọn" value={compact} set={setCompact} />
          </>
        }
      >
        <div className="map-frame">
          <SdMapPanel
            key={map}
            autoId="vehicles"
            ariaLabel="Xe giao hàng"
            items={items}
            layers={layers}
            adapter={map === 'broken' ? broken : sketch}
            mapState={map === 'none' ? 'disabled' : 'auto'}
            density={compact ? 'compact' : 'default'}
            staleAfter={15 * 60_000}
            onSelect={({ item, source }) =>
              report(`Đã chọn ${item.title} từ ${source === 'map' ? 'bản đồ' : 'danh sách'}`)
            }
            renderDetail={({ item: { data } }) => (
              <div className="map-detail">
                <span>Tài xế: {data.driver}</span>
                <span>{data.order ? 'Đang giao ' + data.order : 'Chưa có đơn'}</span>
              </div>
            )}
          />
        </div>
      </Playground>
      <Reference name="SdMapPanel" path="components/map-panel" />
    </>
  );
}
