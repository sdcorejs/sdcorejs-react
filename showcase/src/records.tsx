import { useEffect, useMemo, useRef, useState } from 'react';
import {
  SdButton,
  SdInput,
  SdInputNumber,
  SdTable,
  SdInform,
  SdDataState,
  SdSwitch,
  SdModal,
  SdSideDrawer,
  useSdForm,
  type SdTableOption,
  type SdModalRef,
} from '@sdcorejs/react';
import { Toggle } from './ui';
import './records.scss';

type Row = { id: number; name: string; detail: string; active: boolean; price: number | null };
const customers: Row[] = [
  { id: 1, name: 'Nguyễn An', detail: 'Hà Nội', price: null, active: true },
  { id: 2, name: 'Trần Phương', detail: 'Huế', price: null, active: false },
  { id: 3, name: 'Lê Minh', detail: 'Đà Nẵng', price: null, active: true },
];
const products: Row[] = [
  { id: 1, name: 'Bàn làm việc', detail: 'Nội thất', price: 2500000, active: true },
  { id: 2, name: 'Đèn bàn', detail: 'Chiếu sáng', price: 420000, active: true },
  { id: 3, name: 'Ghế xoay', detail: 'Nội thất', price: 1500000, active: false },
];
const normalize = (text: string) =>
  text.trim().toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');

function Entry({
  product,
  initial,
  all,
  commit,
  remove,
  done,
}: {
  product: boolean;
  initial: Row;
  all: Row[];
  commit: (entry: Row) => void;
  remove: (id: number) => void;
  done: () => void;
}) {
  const ref = useRef<SdModalRef>(null);
  const form = useSdForm();
  const [entry, change] = useState(initial);
  const [state, confirm] = useState<'editing' | 'leave' | 'remove'>('editing');
  const [busy, save] = useState(false);
  const creating = initial.id === 0;
  const entity = product ? 'sản phẩm' : 'khách hàng';
  const title = creating ? 'Tạo mới ' + entity : 'Cập nhật ' + entity + ' #' + initial.id;
  const Overlay = product ? SdSideDrawer : SdModal;
  const dirty = Object.keys(initial).some((key) => entry[key as keyof Row] !== initial[key as keyof Row]);
  const duplicate =
    entry.name.trim() &&
    all.some((row) => row.id !== entry.id && normalize(row.name) === normalize(entry.name));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    ref.current?.open();
    return () => clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  function submit() {
    form.markAllAsTouched();
    if (!form.valid || busy || !entry.name.trim() || duplicate) return;
    save(true);
    timer.current = setTimeout(() => {
      commit({ ...entry, name: entry.name.trim(), detail: entry.detail.trim() });
      ref.current?.forceClose();
    }, 340);
  }
  const fieldsDisabled = busy || state !== 'editing';
  return (
    <Overlay
      ref={ref}
      title={title}
      disableBackdropClose={false}
      onSdClosed={done}
      beforeClose={() => {
        if (busy) return false;
        if (state === 'remove') {
          confirm('editing');
          return false;
        }
        if (dirty) {
          confirm('leave');
          return false;
        }
        return true;
      }}
    >
      <div className="record-editor">
        {state !== 'editing' ? (
          <>
            <p role="alert">
              {state === 'leave' ? 'Bạn có thay đổi chưa lưu.' : 'Xóa bản ghi này khỏi dữ liệu mẫu?'}
            </p>
            <div className="record-actions">
              <SdButton size="md" title="Tiếp tục sửa" type="outline" onClick={() => confirm('editing')} />
              <SdButton
                size="md"
                title={state === 'leave' ? 'Bỏ thay đổi' : 'Xác nhận xóa'}
                color="error"
                type="fill"
                onClick={() => {
                  if (state === 'remove') remove(initial.id);
                  ref.current?.forceClose();
                }}
              />
            </div>
          </>
        ) : (
          <div className="record-actions">
            {!creating && (
              <SdButton
                size="md"
                title="Xóa bản ghi"
                type="text"
                color="error"
                disabled={busy}
                onClick={() => confirm('remove')}
              />
            )}
            {!product && (
              <SdButton
                size="md"
                title="Hủy"
                type="outline"
                disabled={busy}
                onClick={() => ref.current?.close()}
              />
            )}
            <SdButton
              size="md"
              title={creating ? 'Tạo ' + entity : 'Lưu thay đổi'}
              color="primary"
              type="fill"
              loading={busy}
              onClick={submit}
            />
          </div>
        )}
        <SdInput
          form={form}
          name="name"
          label={product ? 'Tên sản phẩm' : 'Tên khách hàng'}
          required
          maxlength={80}
          disabled={fieldsDisabled}
          model={entry.name}
          onModelChange={(v) => change({ ...entry, name: v ?? '' })}
          inlineError={
            duplicate ? 'Tên đã được sử dụng' : entry.name && !entry.name.trim() ? 'Vui lòng nhập tên' : null
          }
        />
        <SdInput
          form={form}
          name="detail"
          label={product ? 'Nhóm sản phẩm' : 'Thành phố'}
          model={entry.detail}
          onModelChange={(v) => change({ ...entry, detail: v ?? '' })}
          disabled={fieldsDisabled}
          required
        />
        {product && (
          <SdInputNumber
            form={form}
            name="price"
            label="Đơn giá"
            min={0}
            precision={0}
            required
            model={entry.price}
            onModelChange={(v) => change({ ...entry, price: v })}
            disabled={fieldsDisabled}
          />
        )}
        <SdSwitch
          form={form}
          name="active"
          label="Đang hoạt động"
          model={entry.active}
          disabled={fieldsDisabled}
          onModelChange={(v) => change({ ...entry, active: !!v })}
        />
      </div>
    </Overlay>
  );
}

function Records({ product }: { product: boolean }) {
  const [all, write] = useState(product ? products : customers);
  const [edit, open] = useState<Row>();
  const [readOnly, restrict] = useState(false),
    [active, filter] = useState(false);
  const [selected, select] = useState<Row[]>([]);
  const [query, search] = useState<string | null>('');
  const [status, notify] = useState('');
  const [phase, read] = useState<'loading' | 'ready' | 'error'>('loading');
  const next = useRef(4);
  useEffect(() => {
    if (phase !== 'loading') return;
    const timer = setTimeout(() => read('ready'), 350);
    return () => clearTimeout(timer);
  }, [phase]);
  const entity = product ? 'sản phẩm' : 'khách hàng';
  const rows = useMemo(
    () =>
      all.filter(
        (row) =>
          (!active || row.active) && normalize(row.name + ' ' + row.detail).includes(normalize(query ?? '')),
      ),
    [active, all, query],
  );
  const option = useMemo<SdTableOption<Row>>(
    () => ({
      type: 'local',
      items: () => rows,
      rowKey: 'id',
      sort: { enable: true },
      filter: { hideInlineFilter: true },
      paginate: { pageSize: 5, hidePageSize: true },
      columns: [
        {
          title: product ? 'Sản phẩm' : 'Khách hàng',
          field: 'name',
          type: 'string',
          sortable: true,
          cell: {
            templateRef: ({ item }) =>
              readOnly ? (
                item.name
              ) : (
                <button className="row-open" onClick={() => open(item)}>
                  {item.name}
                </button>
              ),
          },
        },
        { title: product ? 'Nhóm' : 'Thành phố', type: 'string', field: 'detail', sortable: true },
        ...(product
          ? [{ title: 'Đơn giá', field: 'price', type: 'number', sortable: true, align: 'right' } as const]
          : []),
        {
          title: 'Hoạt động',
          field: 'active',
          type: 'boolean',
          option: { displayOnTrue: 'Có', displayOnFalse: 'Không' },
        },
      ],
      selector: { visible: true, onSelect: (_, values) => select(values ?? []), onSelectAll: select },
    }),
    [product, rows, readOnly],
  );
  function clearFilters() {
    search('');
    filter(false);
    select([]);
  }
  const visible = selected.filter((item) => rows.includes(item));
  return (
    <div className="record-demo">
      <div className="record-actions record-search">
        <SdInput
          label="Tìm theo tên hoặc nhóm"
          model={query}
          onModelChange={(v) => {
            search(v);
            select([]);
          }}
          clearable
        />
        <SdButton
          title={'Thêm ' + entity}
          size="md"
          type="fill"
          color="primary"
          prefixIcon="add"
          disabled={readOnly || phase !== 'ready'}
          onClick={() => open({ id: 0, name: '', detail: '', active: true, price: null })}
        />
      </div>
      <div className="record-actions">
        <Toggle
          label="Đang hoạt động"
          value={active}
          set={(v) => {
            filter(v);
            select([]);
          }}
        />
        <Toggle
          label="Chỉ xem"
          value={readOnly}
          set={(v) => {
            restrict(v);
            select([]);
          }}
        />
        <SdButton
          type="text"
          title="Giả lập lỗi"
          onClick={() => {
            read('error');
            select([]);
          }}
        />
      </div>
      {status && (
        <SdInform key={status} title={status} color="success" closable onSdClosed={() => notify('')} />
      )}
      {phase !== 'ready' ? (
        <SdDataState
          state={phase}
          retryable={phase === 'error'}
          retryLabel="Tải lại"
          onSdRetry={() => read('loading')}
        />
      ) : rows.length === 0 ? (
        <SdDataState
          state="empty"
          title="Không có bản ghi phù hợp"
          actionLabel="Bỏ bộ lọc"
          onSdAction={clearFilters}
        />
      ) : (
        <SdTable option={option} autoId={product ? 'products' : 'customers'} />
      )}
      <p>
        Đã chọn {visible.length} / {rows.length}
        {visible.length > 0 ? ' · ' + visible.map((v) => v.name).join(', ') : ''}
      </p>
      <p className="note">
        Chọn tên trong bảng để chỉnh sửa. Dữ liệu mẫu chỉ tồn tại trên trang này. Khi rời ví dụ, mọi thay đổi
        sẽ được đặt lại.
      </p>
      {edit && (
        <Entry
          product={product}
          initial={edit}
          all={all}
          done={() => open(undefined)}
          commit={(entry) => {
            const saved = entry.id ? entry : { ...entry, id: next.current++ };
            write((list) =>
              entry.id ? list.map((row) => (row.id === entry.id ? saved : row)) : [saved, ...list],
            );
            clearFilters();
            notify((entry.id ? 'Đã cập nhật ' : 'Đã tạo ') + saved.name);
          }}
          remove={(id) => {
            write((list) => list.filter((row) => row.id !== id));
            clearFilters();
            notify('Đã xóa ' + edit.name);
          }}
        />
      )}
    </div>
  );
}
export function Customers() {
  return <Records product={false} />;
}
export function Products() {
  return <Records product />;
}
