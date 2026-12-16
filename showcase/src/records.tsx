import { useEffect, useMemo, useRef, useState } from 'react';
import {
  SdButton,
  SdInput,
  SdInputNumber,
  SdTable,
  SdInform,
  SdAvatar,
  SdBadge,
  SdSwitch,
  SdModal,
  SdSideDrawer,
  useSdForm,
  type SdTableOption,
  type SdTableRef,
  type SdModalRef,
} from '@sdcorejs/react';
import { Toggle } from './ui';
import './records.scss';

type Row = {
  id: number;
  code: string;
  name: string;
  detail: string;
  active: boolean;
  price: number | null;
  alias?: string;
};
const row = (
  id: number,
  prefix: string,
  name: string,
  detail: string,
  price: number,
  active = true,
): Row => ({
  id,
  code: prefix + '-' + String(id).padStart(4, '0'),
  name,
  detail,
  price,
  active,
});
const customers: Row[] = [
  row(1, 'KH', 'Nguyễn An', 'Hà Nội', 128500000),
  row(2, 'KH', 'Trần Phương', 'Huế', 42180000, false),
  row(3, 'KH', 'Lê Minh', 'Đà Nẵng', 1206400000),
  row(4, 'KH', 'Phạm Thu Hà', 'Hà Nội', 9750000),
  row(5, 'KH', 'Vũ Quốc Bảo', 'Huế', 311000000),
  row(6, 'KH', 'Đỗ Ngọc Lan', 'Hà Nội', 0, false),
  row(7, 'KH', 'Hoàng Khánh', 'Huế', 76920000),
  row(8, 'KH', 'Bùi Anh Tuấn', 'Hà Nội', 58300000),
];
const products: Row[] = [
  row(1, 'SP', 'Bàn làm việc', 'Nội thất', 2500000),
  row(2, 'SP', 'Đèn bàn', 'Chiếu sáng', 420000),
  row(3, 'SP', 'Ghế xoay', 'Nội thất', 1500000, false),
  row(4, 'SP', 'Kệ sách', 'Nội thất', 1890000),
  row(5, 'SP', 'Đèn sàn', 'Chiếu sáng', 1250000),
  row(6, 'SP', 'Tủ hồ sơ', 'Nội thất', 3200000, false),
  row(7, 'SP', 'Thảm trải sàn', 'Trang trí', 960000),
];
const status = ({ active }: Row) => ({
  title: active ? 'Đang hoạt động' : 'Ngừng',
  color: active ? ('success' as const) : ('secondary' as const),
});

/** Keeps the table option stable while rows change, so editing a row does not reset its filters. */
function createStore(rows: Row[]) {
  let failed = false;
  return {
    all: () => rows,
    write(update: (rows: Row[]) => Row[]) {
      rows = update(rows);
    },
    fail() {
      failed = true;
    },
    async read() {
      await new Promise((resolve) => setTimeout(resolve, 250));
      if (failed) {
        failed = false;
        throw new Error('Simulated failure');
      }
      // The table matches text as typed. A folded copy of the name also finds it without accents.
      return rows.map((item) => ({ ...item, alias: normalize(item.name) }));
    },
  };
}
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
  const footer =
    state === 'editing' ? (
      <>
        {!creating && (
          <span className="sd-overlay-footer__start">
            <SdButton
              title="Xóa bản ghi"
              type="text"
              color="error"
              disabled={busy}
              onClick={() => confirm('remove')}
            />
          </span>
        )}
        <SdButton title="Hủy" type="outline" disabled={busy} onClick={() => ref.current?.close()} />
        <SdButton
          title={creating ? 'Tạo ' + entity : 'Lưu thay đổi'}
          color="primary"
          type="fill"
          loading={busy}
          onClick={submit}
        />
      </>
    ) : (
      <>
        <SdButton title="Tiếp tục sửa" type="outline" onClick={() => confirm('editing')} />
        <SdButton
          title={state === 'leave' ? 'Bỏ thay đổi' : 'Xác nhận xóa'}
          color="error"
          type="fill"
          onClick={() => {
            if (state === 'remove') remove(initial.id);
            ref.current?.forceClose();
          }}
        />
      </>
    );
  return (
    <Overlay
      ref={ref}
      title={title}
      width={product ? '440px' : 'sm'}
      footer={footer}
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
        {state !== 'editing' && (
          <p role="alert" className="record-warning">
            {state === 'leave'
              ? 'Bạn có thay đổi chưa lưu. Rời đi sẽ mất các thay đổi này.'
              : 'Xóa ' + initial.name + ' khỏi dữ liệu mẫu? Không thể hoàn tác.'}
          </p>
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
  const [store] = useState(() => createStore(product ? products : customers));
  const table = useRef<SdTableRef<Row>>(null);
  const [edit, open] = useState<Row>();
  const [readOnly, restrict] = useState(false);
  const [message, notify] = useState('');
  const entity = product ? 'sản phẩm' : 'khách hàng';
  const option = useMemo<SdTableOption<Row>>(() => {
    const setActive = (items: Row[], active: boolean) => {
      store.write((rows) =>
        rows.map((item) => (items.some(({ id }) => id === item.id) ? { ...item, active } : item)),
      );
      table.current?.reload();
      notify((active ? 'Đã mở lại ' : 'Đã ngừng ') + items.length + ' ' + entity);
    };
    return {
      type: 'local',
      items: store.read,
      rowKey: 'id',
      sort: { enable: true },
      filter: {
        mode: 'query-bar',
        quickSearch: { containFields: ['name', 'alias', 'code'], placeholder: 'Tìm theo tên hoặc mã' },
      },
      paginate: { pageSize: 5, pages: [5, 10, 20] },
      mobile: {
        rowLabel: (item) => item.name,
        template: {
          data: (item) => ({
            title: 'name',
            subtitle: { text: item.code + ', ' + item.detail },
            highlight: 'price',
            badge: status(item),
          }),
        },
      },
      columns: [
        {
          title: product ? 'Sản phẩm' : 'Khách hàng',
          field: 'name',
          type: 'string',
          sortable: true,
          cell: {
            templateRef: ({ item }) => (
              <span className="row-name">
                {!product && <SdAvatar src={item.name} size={28} />}
                {readOnly ? (
                  item.name
                ) : (
                  <button type="button" className="row-open" onClick={() => open(item)}>
                    {item.name}
                  </button>
                )}
              </span>
            ),
          },
        },
        { title: 'Mã', type: 'string', field: 'code', sortable: true },
        { title: product ? 'Nhóm' : 'Thành phố', type: 'string', field: 'detail', sortable: true },
        { title: product ? 'Đơn giá (₫)' : 'Doanh số (₫)', field: 'price', type: 'number', sortable: true },
        {
          title: 'Trạng thái',
          field: 'active',
          type: 'boolean',
          option: { displayOnTrue: 'Đang hoạt động', displayOnFalse: 'Ngừng' },
          cell: { templateRef: ({ item }) => <SdBadge type="round" {...status(item)} /> },
        },
      ],
      selector: {
        visible: true,
        message: (items) => 'Đã chọn ' + items.length + ' ' + entity,
        actions: readOnly
          ? []
          : [
              { title: 'Ngừng hoạt động', click: (items) => setActive(items, false) },
              { title: 'Mở lại', click: (items) => setActive(items, true) },
            ],
      },
    };
  }, [product, readOnly, store, entity]);
  function saved(text: string) {
    table.current?.clearFilter();
    table.current?.reload();
    notify(text);
  }
  return (
    <div className="record-demo">
      <div className="record-head">
        <Toggle label="Chỉ xem" value={readOnly} set={restrict} />
        <SdButton
          type="text"
          title="Giả lập lỗi"
          onClick={() => {
            store.fail();
            table.current?.reload();
          }}
        />
        <SdButton
          title={'Thêm ' + entity}
          type="fill"
          color="primary"
          prefixIcon="add"
          disabled={readOnly}
          onClick={() =>
            open({ id: 0, code: '', name: '', detail: '', active: true, price: product ? null : 0 })
          }
        />
      </div>
      {message && (
        <SdInform key={message} title={message} color="success" closable onSdClosed={() => notify('')} />
      )}
      <SdTable ref={table} option={option} autoId={product ? 'products' : 'customers'} />
      <p className="note">
        Chọn tên để chỉnh sửa. Dữ liệu mẫu chỉ tồn tại trên trang này. Khi rời ví dụ, mọi thay đổi sẽ được đặt
        lại.
      </p>
      {edit && (
        <Entry
          product={product}
          initial={edit}
          all={store.all()}
          done={() => open(undefined)}
          commit={(entry) => {
            store.write((rows) => {
              if (entry.id) return rows.map((item) => (item.id === entry.id ? entry : item));
              const id = Math.max(0, ...rows.map((item) => item.id)) + 1;
              return [
                row(id, product ? 'SP' : 'KH', entry.name, entry.detail, entry.price ?? 0, entry.active),
                ...rows,
              ];
            });
            saved((entry.id ? 'Đã cập nhật ' : 'Đã tạo ') + entry.name);
          }}
          remove={(id) => {
            store.write((rows) => rows.filter((item) => item.id !== id));
            saved('Đã xóa ' + edit.name);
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
