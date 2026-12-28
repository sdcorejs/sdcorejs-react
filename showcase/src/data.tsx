import { useMemo, useState } from 'react';
import {
  SdSegmented,
  SdTable,
  SdTree,
  type SdTableOption,
  type SdTreeComponentOption,
} from '@sdcorejs/react';
import { BudgetDemo } from './budget';
import { LibraryDemo } from './folders';
import { DeliveriesDemo } from './deliveries';
import { OrdersDemo } from './orders';
import { guideAt } from './library';
import { Playground, Reference, Toggle } from './ui';

const customers = [
  { id: 1, name: 'Nguyễn Hà', city: 'Huế', orders: 12, since: '2024-03-02' },
  { id: 2, name: 'Trần Sơn', city: 'Hà Nội', orders: 3, since: '2025-07-18' },
  { id: 3, name: 'An Bình', city: 'Đà Nẵng', orders: 7, since: '2023-11-09' },
  { id: 4, name: 'Mai Chi', city: 'Hà Nội', orders: 0, since: '2026-01-21' },
];
type Customer = (typeof customers)[number];
const cities = [
  { id: 'Hà Nội', name: 'Hà Nội' },
  { id: 'Huế', name: 'Huế' },
  { id: 'Đà Nẵng', name: 'Đà Nẵng' },
];
const columns: SdTableOption<Customer>['columns'] = [
  { field: 'name', type: 'string', title: 'Khách hàng', sortable: true },
  {
    field: 'city',
    type: 'values',
    title: 'Thành phố',
    sortable: true,
    option: { items: cities, valueField: 'id', displayField: 'name', selection: 'MULTIPLE' },
  },
  { field: 'orders', type: 'number', title: 'Đơn hàng', filter: { operator: { enable: true } } },
  { field: 'since', type: 'date', title: 'Khách từ' },
];

export function TableDemo() {
  const [paging, page] = useState(true),
    [multi, allow] = useState(true),
    [bar, layout] = useState<'search-bar' | 'query-bar'>('search-bar'),
    [onSearch, waitForSearch] = useState(false),
    [selected, select] = useState<Customer[]>([]);
  const [revision, refresh] = useState(0);
  const option = useMemo<SdTableOption<Customer>>(
    () => ({
      type: 'local',
      rowKey: 'id',
      items: () => customers,
      columns,
      sort: { enable: true },
      filter: {
        mode: bar,
        applyOn: onSearch ? 'search' : 'commit',
        savedFilters: { key: 'showcase-customers' },
        search: { containFields: ['name'], placeholder: 'Tên khách hàng' },
      },
      paginate: paging ? { pageSize: 2, hidePageSize: true } : { hidden: true, pageSize: customers.length },
      selector: {
        visible: true,
        single: !multi,
        preserveSelection: true,
        onSelect: (_, items) => select(items ?? []),
        onSelectAll: select,
      },
    }),
    [paging, multi, bar, onSearch],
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
  filter: {
    mode: '${bar}', applyOn: '${onSearch ? 'search' : 'commit'}',
    savedFilters: { key: 'showcase-customers' },
    search: { containFields: ['name'], placeholder: 'Tên khách hàng' },
  },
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
          layout('search-bar');
          waitForSearch(false);
          reset();
        }}
        controls={
          <>
            <SdSegmented
              label="filter.mode"
              size="sm"
              items={[
                { value: 'search-bar', label: 'search-bar' },
                { value: 'query-bar', label: 'query-bar' },
              ]}
              model={bar}
              onModelChange={(v) => {
                layout(v === 'query-bar' ? v : 'search-bar');
                reset();
              }}
            />
            <Toggle
              label="Chờ bấm Tìm kiếm"
              value={onSearch}
              set={(v) => {
                waitForSearch(v);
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
      <OrdersDemo />
      <BudgetDemo />
      <DeliveriesDemo />
      <Reference name="SdTable" path="components/table">
        <p className="note">
          Giữ tham chiếu <code>option</code> ổn định giữa các lần render. Với <code>type="server"</code>, hàm
          đọc nhận bộ lọc và số trang tính từ 0. Trả về <code>items</code> kèm <code>total</code> hoặc dùng{' '}
          <code>hasMore</code> khi chưa có tổng số dòng.
        </p>
        <p className="note">
          Bộ lọc theo Core UI Angular <code>085d4788d</code>: thanh tìm kiếm hoặc query bar,{' '}
          <code>applyOn</code>, trường bắt buộc và bộ lọc đã lưu. Xem mục Filters của{' '}
          <a href={guideAt('components/table/sd-table.md')}>sd-table.md</a>.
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
      <LibraryDemo />
      <Reference name="SdTree" path="components/tree">
        <p className="note">
          Dữ liệu tĩnh dùng <code>children</code>. Với <code>loadType="lazy"</code>, trả về các nút con trong{' '}
          <code>onExpandChildren</code>. Mỗi nút cần một mã duy nhất.
        </p>
      </Reference>
    </>
  );
}
