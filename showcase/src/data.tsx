import { useMemo, useState } from 'react';
import {
  SdSegmented,
  SdTable,
  SdTree,
  type SdTableOption,
  type SdTreeComponentOption,
} from '@sdcorejs/react';
import { Playground, Reference, Toggle } from './ui';

const customers = [
  { id: 1, name: 'Nguyễn Hà', city: 'Huế' },
  { id: 2, name: 'Trần Sơn', city: 'Hà Nội' },
  { id: 3, name: 'An Bình', city: 'Đà Nẵng' },
  { id: 4, name: 'Mai Chi', city: 'Hà Nội' },
];
type Customer = (typeof customers)[number];
const columns: SdTableOption<Customer>['columns'] = [
  { field: 'name', type: 'string', title: 'Khách hàng', sortable: true },
  { field: 'city', type: 'string', title: 'Thành phố', sortable: true },
];

export function TableDemo() {
  const [paging, page] = useState(true),
    [multi, allow] = useState(true),
    [bar, layout] = useState<'default' | 'query-bar'>('default'),
    [selected, select] = useState<Customer[]>([]);
  const [revision, refresh] = useState(0);
  const option = useMemo<SdTableOption<Customer>>(
    () => ({
      type: 'local',
      rowKey: 'id',
      items: () => customers,
      columns,
      sort: { enable: true },
      filter: { mode: bar },
      paginate: paging ? { pageSize: 2, hidePageSize: true } : { hidden: true, pageSize: customers.length },
      selector: {
        visible: true,
        single: !multi,
        preserveSelection: true,
        onSelect: (_, items) => select(items ?? []),
        onSelectAll: select,
      },
    }),
    [paging, multi, bar],
  );
  function reset() {
    select([]);
    refresh((n) => n + 1);
  }
  const code = `import { SdTable, type SdTableOption } from '@sdcorejs/react/components/table';

const rows = ${JSON.stringify(customers, null, 2)};
const option: SdTableOption<typeof rows[number]> = {
  type: 'local', rowKey: 'id', items: () => rows,
  columns: ${JSON.stringify(columns, null, 2)},
  sort: { enable: true },
  filter: { mode: '${bar}' },
  paginate: ${JSON.stringify(option.paginate)},
  selector: { visible: true, single: ${!multi}, preserveSelection: true }
};

export const Customers = () => <SdTable option={option} />;`;
  return (
    <>
      <Playground
        code={code}
        onReset={() => {
          page(true);
          allow(true);
          layout('default');
          reset();
        }}
        controls={
          <>
            <SdSegmented
              label="filter.mode"
              size="sm"
              items={[
                { value: 'default', label: 'default' },
                { value: 'query-bar', label: 'query-bar' },
              ]}
              model={bar}
              onModelChange={(v) => {
                layout(v === 'query-bar' ? v : 'default');
                reset();
              }}
            />
            <Toggle
              label="Phân trang"
              value={paging}
              set={(v) => {
                page(v);
                reset();
              }}
            />
            <Toggle
              label="Chọn nhiều dòng"
              value={multi}
              set={(v) => {
                allow(v);
                reset();
              }}
            />
          </>
        }
        feedback={
          <>
            Đã chọn {selected.length} / {customers.length}
          </>
        }
      >
        <div className="data-demo data-demo--table">
          <SdTable key={revision} option={option} autoId="customers" />
        </div>
      </Playground>
      <Reference name="SdTable" path="components/table">
        <p className="note">
          Giữ tham chiếu <code>option</code> ổn định giữa các lần render. Với <code>type="server"</code>, hàm
          đọc nhận bộ lọc và số trang tính từ 0. Trả về <code>items</code> kèm <code>total</code> hoặc dùng{' '}
          <code>hasMore</code> khi chưa có tổng số dòng.
        </p>
      </Reference>
    </>
  );
}

const branches = [
  {
    id: 'vn',
    label: 'Việt Nam',
    data: 'VN',
    children: [
      { id: 'ha-noi', label: 'Hà Nội', data: 'HAN' },
      { id: 'hue', label: 'Huế', data: 'HUI' },
      { id: 'da-nang', label: 'Đà Nẵng', data: 'DAD' },
    ],
  },
];
export function TreeDemo() {
  const [cascade, change] = useState(true),
    [selection, select] = useState<string[]>([]);
  const [revision, refresh] = useState(0);
  const option = useMemo<SdTreeComponentOption<string>>(
    () => ({
      items: branches,
      tree: { loadType: 'static', defaultExpanded: true },
      selector: { visible: true, cascade: cascade ? 'descendants' : 'independent' },
    }),
    [cascade],
  );
  const code = `import { SdTree, type SdTreeComponentOption } from '@sdcorejs/react/components/tree';

const option: SdTreeComponentOption<string> = ${JSON.stringify(option, null, 2)};

export const Places = () => <SdTree option={option} />;`;
  function reset() {
    select([]);
    refresh((n) => n + 1);
  }
  return (
    <>
      <Playground
        code={code}
        onReset={() => {
          change(true);
          reset();
        }}
        controls={
          <Toggle
            label="Chọn cả nhánh"
            value={cascade}
            set={(v) => {
              change(v);
              reset();
            }}
          />
        }
        feedback={selection.length ? selection.join(' · ') : 'Chưa chọn địa điểm'}
      >
        <div className="data-demo">
          <SdTree key={revision} option={option} onSelectedItemsChange={select} />
        </div>
      </Playground>
      <Reference name="SdTree" path="components/tree">
        <p className="note">
          Dữ liệu tĩnh dùng <code>children</code>. Với <code>loadType="lazy"</code>, trả về các nút con trong{' '}
          <code>onExpandChildren</code>. Mỗi nút cần một mã duy nhất.
        </p>
      </Reference>
    </>
  );
}
