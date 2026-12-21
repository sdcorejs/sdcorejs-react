import { useMemo, useState } from 'react';
import {
  SdQueryBar,
  SdQueryBuilder,
  SdSegmented,
  type SdQuery,
  type SdQueryBuilderField,
  type SdQueryField,
} from '@sdcorejs/react';
import type { Filter } from '@sdcorejs/utils/models';
import { Playground, Reference, Toggle } from './ui';

type Order = { code: string; status: string; total: number; createdAt: string; paid: boolean };
const statuses = [
  { id: 'new', name: 'Mới' },
  { id: 'paid', name: 'Đã thanh toán' },
  { id: 'shipped', name: 'Đã giao' },
];
const queryFields: SdQueryField<Order>[] = [
  { key: 'code', label: 'Mã đơn', type: 'string', operators: true },
  {
    key: 'status',
    label: 'Trạng thái',
    type: 'values',
    option: { items: statuses, valueField: 'id', displayField: 'name' },
  },
  { key: 'total', label: 'Tổng tiền', type: 'number', operators: true },
  { key: 'createdAt', label: 'Ngày tạo', type: 'date' },
  { key: 'paid', label: 'Đã trả', type: 'boolean', trueLabel: 'Có', falseLabel: 'Chưa' },
];

export function QueryBarDemo() {
  const [applyOn, setApplyOn] = useState<'search' | 'commit'>('search'),
    [required, setRequired] = useState(false),
    [applied, setApplied] = useState<SdQuery<Order>>({ filters: [] }),
    [revision, refresh] = useState(0);
  const fields = useMemo(
    () =>
      required
        ? queryFields.map((field) => (field.key === 'status' ? { ...field, required: true } : field))
        : queryFields,
    [required],
  );
  const code = `import { SdQueryBar, type SdQueryField } from '@sdcorejs/react/components/query-bar';

const fields: SdQueryField<Order>[] = [
  { key: 'code', label: 'Mã đơn', type: 'string', operators: true },
  { key: 'status', label: 'Trạng thái', type: 'values',${required ? ' required: true,' : ''}
    option: { items: statuses, valueField: 'id', displayField: 'name' } },
  { key: 'total', label: 'Tổng tiền', type: 'number', operators: true },
  { key: 'createdAt', label: 'Ngày tạo', type: 'date' },
  { key: 'paid', label: 'Đã trả', type: 'boolean' },
];

export const Orders = () => (
  <SdQueryBar option={{ fields, showSearch: true, applyOn: '${applyOn}',
    showSavedFilters: true, savedFiltersKey: 'orders', onApply: (query) => load(query) }} />
);`;
  return (
    <>
      <Playground
        code={code}
        onReset={() => {
          setApplyOn('search');
          setRequired(false);
          setApplied({ filters: [] });
          refresh((n) => n + 1);
        }}
        controls={
          <>
            <SdSegmented
              label="applyOn"
              size="sm"
              items={[
                { value: 'search', label: 'search' },
                { value: 'commit', label: 'commit' },
              ]}
              model={applyOn}
              onModelChange={(v) => setApplyOn(v === 'commit' ? 'commit' : 'search')}
            />
            <Toggle label="Trạng thái bắt buộc" value={required} set={setRequired} />
          </>
        }
        feedback={<code className="filter-demo__output">{JSON.stringify(applied)}</code>}
      >
        <div className="filter-demo">
          <SdQueryBar<Order>
            key={revision + String(required)}
            option={{
              autoId: 'orders',
              fields,
              showSearch: true,
              applyOn,
              showSavedFilters: true,
              savedFiltersKey: 'showcase-orders',
              onApply: setApplied,
            }}
          />
        </div>
      </Playground>
      <Reference name="SdQueryBar" path="components/query-bar">
        <p className="note">
          Theo Core UI Angular <code>085d4788d</code>. Gõ để chọn trường, Enter để tìm theo từ khoá, Backspace
          hai lần để bỏ chip cuối. Bộ lọc đã lưu nằm trong trình duyệt.
        </p>
      </Reference>
    </>
  );
}

const builderFields: SdQueryBuilderField[] = [
  { key: 'code', label: 'Mã đơn', type: 'string' },
  {
    key: 'status',
    label: 'Trạng thái',
    type: 'values',
    values: statuses.map((item) => ({ value: item.id, display: item.name })),
  },
  { key: 'total', label: 'Tổng tiền', type: 'number', compareGroup: 'money' },
  { key: 'discount', label: 'Giảm giá', type: 'number', compareGroup: 'money' },
  { key: 'createdAt', label: 'Ngày tạo', type: 'date' },
  { key: 'paid', label: 'Đã trả', type: 'boolean', trueLabel: 'Có', falseLabel: 'Chưa' },
];
const seed = {
  operator: 'AND',
  data: [
    { field: 'status', operator: 'IN', data: ['paid'] },
    {
      operator: 'OR',
      data: [
        { field: 'total', operator: 'GREATER_THAN', data: 1000000 },
        {
          field: 'createdAt',
          operator: 'GREATER_THAN',
          dataType: 'date-relative',
          data: { amount: 7, direction: 'previous', unit: 'day' },
        },
      ],
    },
  ],
} as unknown as Filter;

export function QueryBuilderDemo() {
  const [value, setValue] = useState<Filter | null>(seed),
    [view, setView] = useState(false),
    [compare, setCompare] = useState(true),
    [disabled, setDisabled] = useState(false);
  const code = `import { SdQueryBuilder, type SdQueryBuilderField } from '@sdcorejs/react/components/query-builder';

export function Rules() {
  const [value, setValue] = useState<Filter | null>(null);
  return <SdQueryBuilder option={{ fields, value, onValueChange: setValue,
    mode: '${view ? 'view' : 'edit'}', comparisonMode: '${compare ? 'value-or-field' : 'value-only'}'${disabled ? ', disabled: true' : ''} }} />;
}`;
  return (
    <>
      <Playground
        code={code}
        onReset={() => {
          setValue(seed);
          setView(false);
          setCompare(true);
          setDisabled(false);
        }}
        controls={
          <>
            <Toggle label="Chỉ xem" value={view} set={setView} />
            <Toggle label="So sánh với trường" value={compare} set={setCompare} />
            <Toggle label="Vô hiệu" value={disabled} set={setDisabled} />
          </>
        }
        feedback={<code className="filter-demo__output">{JSON.stringify(value)}</code>}
      >
        <div className="filter-demo">
          <SdQueryBuilder
            option={{
              autoId: 'rules',
              fields: builderFields,
              value,
              mode: view ? 'view' : 'edit',
              comparisonMode: compare ? 'value-or-field' : 'value-only',
              disabled,
              onValueChange: setValue,
            }}
          />
        </div>
      </Playground>
      <Reference name="SdQueryBuilder" path="components/query-builder">
        <p className="note">
          Theo Core UI Angular <code>085d4788d</code>. Nút “+” thêm điều kiện hoặc nhóm, AND / OR nối các phần
          tử của từng nhóm. Điều kiện chưa đủ vẫn ở trên màn hình nhưng không vào bộ lọc.
        </p>
      </Reference>
    </>
  );
}
