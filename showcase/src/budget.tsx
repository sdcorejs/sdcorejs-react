import { useMemo, useState } from 'react';
import { SdSegmented, SdTable, type SdTableColumn, type SdTableOption } from '@sdcorejs/react';
import { Playground, Toggle } from './ui';

type Item = {
  code: string;
  name: string;
  team: string;
  kind: 'buy' | 'rent' | 'own';
  approved: boolean;
  cost: number;
  children?: Item[];
};
const kinds = [
  { id: 'buy', name: 'Mua mới', color: 'primary' },
  { id: 'rent', name: 'Thuê', color: 'warning' },
  { id: 'own', name: 'Có sẵn', color: 'secondary' },
] as const;
const item = (
  code: string,
  name: string,
  team: string,
  kind: Item['kind'],
  cost: number,
  children?: Item[],
): Item => ({ code, name, team, kind, cost, approved: cost < 30_000_000, children });
const plan: Item[] = [
  item('A', 'Sân khấu', 'Kỹ thuật', 'rent', 74_000_000, [
    item('A1', 'Khung và sàn', 'Kỹ thuật', 'rent', 32_000_000),
    item('A2', 'Âm thanh, ánh sáng', 'Kỹ thuật', 'rent', 42_000_000, [
      item('A2.1', 'Loa và bàn trộn', 'Kỹ thuật', 'rent', 24_000_000),
      item('A2.2', 'Đèn', 'Kỹ thuật', 'own', 18_000_000),
    ]),
  ]),
  item('B', 'Truyền thông', 'Nội dung', 'buy', 26_500_000, [
    item('B1', 'Ấn phẩm in', 'Nội dung', 'buy', 9_500_000),
    item('B2', 'Quay phim', 'Nội dung', 'rent', 17_000_000),
  ]),
  item('C', 'Tiệc trà', 'Hậu cần', 'buy', 12_800_000),
  item('D', 'Bảng tên và quà', 'Hậu cần', 'buy', 21_000_000),
];
const leaves = (items: Item[]): Item[] =>
  items.flatMap((entry) => (entry.children ? leaves(entry.children) : [entry]));

const columns: SdTableColumn<Item>[] = [
  {
    field: 'name',
    type: 'string',
    title: 'Hạng mục',
    sortable: true,
    // Names the rows of the totals.
    aggregate: { templateRef: ({ kind }) => (kind === 'total' ? 'Tổng cộng' : 'Cộng') },
  },
  { field: 'code', type: 'string', title: 'Mã', cell: { copiable: true } },
  { field: 'team', type: 'string', title: 'Nhóm phụ trách' },
  {
    field: 'kind',
    type: 'values',
    title: 'Hình thức',
    option: { items: [...kinds], valueField: 'id', displayField: 'name' },
    useBadge: (value) => ({ color: kinds.find((kind) => kind.id === value)?.color }),
  },
  {
    field: 'approved',
    type: 'boolean',
    title: 'Phê duyệt',
    option: { displayOnTrue: 'Đã duyệt', displayOnFalse: 'Chờ duyệt' },
  },
  { field: 'cost', type: 'number', title: 'Chi phí (₫)', sortable: true, aggregate: 'SUM' },
];

type Mode = 'tree' | 'group' | 'order';
const modes: { value: Mode; label: string }[] = [
  { value: 'tree', label: 'Dòng cây' },
  { value: 'group', label: 'Gom nhóm' },
  { value: 'order', label: 'Đổi thứ tự' },
];
const parts: Record<Mode, string> = {
  tree: `  items: () => plan, // mỗi dòng có thể có children
  tree: { loadType: 'static', defaultExpanded: 1 },
  aggregate: { tree: { subtotal: true } },`,
  group: `  items: () => works,
  group: { fields: ['team'], collapsible: true },
  aggregate: { group: true },`,
  order: `  items: () => works,
  rowReorder: { enabled: true, onChange: (rows) => saveOrder(rows) },`,
};
const code = (
  mode: Mode,
  selecting: boolean,
) => `import { SdTable, type SdTableOption } from '@sdcorejs/react/components/table';

const option: SdTableOption<Item> = {
  type: 'local', rowKey: 'code',
${parts[mode]}${selecting ? '\n  selector: { visible: true },' : ''}
  columns: [
    { field: 'name', type: 'string', title: 'Hạng mục',
      aggregate: { templateRef: ({ kind }) => (kind === 'total' ? 'Tổng cộng' : 'Cộng') } },
    { field: 'code', type: 'string', title: 'Mã', cell: { copiable: true } },
    { field: 'kind', type: 'values', title: 'Hình thức',
      option: { items: kinds, valueField: 'id', displayField: 'name' },
      useBadge: (value) => ({ color: colorOf(value) }) },
    { field: 'approved', type: 'boolean', title: 'Phê duyệt' },
    { field: 'cost', type: 'number', title: 'Chi phí (₫)', aggregate: 'SUM' },
  ],
};

export const Budget = () => <SdTable option={option} />;`;

/** Rows below rows, groups, totals and dragging. */
export function BudgetDemo() {
  const [mode, setMode] = useState<Mode>('tree');
  const [selecting, setSelecting] = useState(false);
  const [message, tell] = useState('');
  const option = useMemo<SdTableOption<Item>>(() => {
    const own: Record<Mode, Partial<SdTableOption<Item>>> = {
      tree: {
        tree: { loadType: 'static', defaultExpanded: 1 },
        aggregate: { tree: { subtotal: true } },
      },
      group: {
        group: { fields: ['team'], collapsible: true },
        aggregate: { group: true },
      },
      order: {
        rowReorder: {
          enabled: true,
          onChange: (rows, moved, from, to) =>
            tell(
              `${moved.name}: vị trí ${from + 1} → ${to + 1}. Thứ tự mới: ${rows.map((r) => r.code).join(', ')}`,
            ),
        },
      },
    };
    return {
      type: 'local',
      rowKey: 'code',
      items: () => (mode === 'tree' ? plan : leaves(plan)),
      columns,
      sort: { enable: mode !== 'order' },
      filter: {
        hideInlineFilter: true,
        search: { containFields: ['name', 'code'], placeholder: 'Tên hoặc mã hạng mục' },
      },
      paginate: { hidden: true },
      selector: { visible: selecting },
      mobile: {
        rowLabel: (row) => row.name,
        template: {
          data: (row) => ({
            title: 'name',
            subtitle: { text: row.code + ' · ' + row.team },
            highlight: 'cost',
            badge: 'kind',
            fields: ['approved'],
          }),
        },
      },
      ...own[mode],
    } as SdTableOption<Item>;
  }, [mode, selecting]);
  return (
    <>
      <h2>Dòng cây, nhóm, dòng tổng và đổi thứ tự</h2>
      <p className="note">
        Cột có <code>aggregate</code> được cộng ở cuối bảng. Tay kéo cũng dùng được bằng phím: Space để nhấc,
        mũi tên để chuyển, Space để đặt xuống, Escape để bỏ.
      </p>
      <Playground
        label="Thử bảng dự toán"
        code={code(mode, selecting)}
        onReset={() => {
          setMode('tree');
          setSelecting(false);
          tell('');
        }}
        controls={
          <>
            <SdSegmented
              label="Kiểu bảng"
              size="sm"
              items={modes}
              model={mode}
              onModelChange={(value) => {
                setMode((value as Mode | null) ?? 'tree');
                tell('');
              }}
            />
            <Toggle label="Chọn dòng" value={selecting} set={setSelecting} />
          </>
        }
        feedback={mode === 'order' ? message || 'Chưa đổi thứ tự' : undefined}
      >
        <div className="data-demo data-demo--table">
          <SdTable option={option} autoId="budget" />
        </div>
      </Playground>
    </>
  );
}
