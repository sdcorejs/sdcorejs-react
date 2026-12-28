# Form

Tạo hoặc cập nhật một bản ghi trong một bước: `SdPageForm`. Route mẫu: `/pattern/product/create` và `/pattern/product/:id/update` (một section), `/pattern/order/create` và `/pattern/order/:id/update` (dòng hàng nhập trực tiếp, mục lục; thêm `?lines=table` để xem cùng bảng dựng bằng `SdTable`), `/pattern/settings` (một bản ghi, nhiều nhóm, trạng thái lưu ở footer).

## Khi nào dùng / khi nào không

- Dùng khi form cần cả trang: nhiều nhóm, bảng dòng chi tiết, hoặc người dùng cần tập trung.
- Form ngắn sửa ngay trên danh sách: dùng drawer ([drawer](drawer.md)).
- Nhiều bước có điều kiện chuyển bước: dùng [flow](flow.md).

## Code mẫu

Nhóm field nằm trong component `-form` dùng chung cho tạo và cập nhật. Mỗi field nhận giá trị và hàm đổi giá trị, cùng `form` + `name` để form biết field nào còn lỗi:

<!-- @source features/product/components/general-information-form.tsx -->
```tsx
import { SdSection } from '@sdcorejs/react/components/section';
import { SdInput } from '@sdcorejs/react/forms/input';
import { SdInputNumber } from '@sdcorejs/react/forms/input-number';
import type { RecordForm } from '../../../utils/use-record-form.js';
import type { ProductSaveReq } from '../services/product.model.js';
import { ProductStatusSelect } from './product-status-select.js';

export interface GeneralInformationFormProps {
  record: RecordForm<ProductSaveReq>;
  /** The code of a product stays what it was when it was created. */
  editing?: boolean;
}

/** The part "Thông tin chung" of the product form, for create and update. */
export function GeneralInformationForm({ record, editing }: GeneralInformationFormProps) {
  const { form, draft, errors } = record;
  const { value, patch } = draft;
  return (
    <SdSection title="Thông tin chung">
      <div className="sd-pattern-grid">
        <SdInput
          form={form}
          name="code"
          label="Mã sản phẩm"
          autoId="product-code"
          model={value.code}
          onModelChange={(code) => patch({ code: code ?? '' })}
          disabled={editing}
          inlineError={errors['code']}
          maxlength={20}
          required
        />
        <SdInput
          form={form}
          name="name"
          label="Tên sản phẩm"
          autoId="product-name"
          model={value.name}
          onModelChange={(name) => patch({ name: name ?? '' })}
          inlineError={errors['name']}
          maxlength={100}
          required
        />
        <SdInput
          form={form}
          name="unit"
          label="Đơn vị tính"
          autoId="product-unit"
          model={value.unit}
          onModelChange={(unit) => patch({ unit: unit ?? '' })}
          maxlength={20}
        />
        <SdInputNumber
          form={form}
          name="price"
          label="Giá bán (₫)"
          autoId="product-price"
          type="positive"
          precision={0}
          model={value.price}
          onModelChange={(price) => patch({ price })}
          inlineError={errors['price']}
          required
        />
        <ProductStatusSelect form={form} model={value.status} onModelChange={(status) => patch({ status })} />
      </div>
    </SdSection>
  );
}
```

Trang tạo: Hủy · Tạo sản phẩm ở `headerRight`, lưu lỗi thì focus field lỗi đầu tiên và gắn lỗi của API vào field, lưu xong sang chi tiết bằng `replace`:

<!-- @source features/product/pages/create.page.tsx -->
```tsx
import { SdButton } from '@sdcorejs/react/components/button';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPageForm } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { GeneralInformationForm } from '../components/general-information-form.js';
import type { ProductSaveReq } from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

const EMPTY: ProductSaveReq = { code: '', name: '', unit: 'Cái', price: 0, status: 'active' };

export default function CreatePage() {
  const products = useApiService(ProductService);
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const list = href(['product']);
  const record = useRecordForm({
    id: 'product-create',
    initial: EMPTY,
    save: (value) => products.create(value),
    onSaved(product) {
      notify.success(`Đã tạo sản phẩm ${product.code}.`);
      // Back on the page of the product leads to the list, not to the form again.
      go(href(['product', product.id, 'detail']), { replace: true });
    },
  });
  const { host, saving, submit } = record;
  return (
    <SdPageForm
      title="Tạo mới sản phẩm"
      backLink={list}
      headerRight={
        <div className="sd-pattern-actions">
          <SdButton title="Hủy" type="outline" autoId="product-cancel" onClick={() => go(list)} />
          <SdButton
            title="Tạo sản phẩm"
            prefixIcon="save"
            type="fill"
            color="primary"
            autoId="product-save"
            loading={saving}
            onClick={() => void submit()}
          />
        </div>
      }
    >
      <div ref={host} className="sd-pattern-stack">
        <GeneralInformationForm record={record} />
      </div>
    </SdPageForm>
  );
}
```

Trang cập nhật: mã bị khóa, thay đổi tính theo giá trị:

<!-- @source features/product/pages/update.page.tsx -->
```tsx
import { SdButton } from '@sdcorejs/react/components/button';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPageForm } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { GeneralInformationForm } from '../components/general-information-form.js';
import type { ProductDto, ProductSaveReq } from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

const saveReq = ({ code, name, unit, price, status }: ProductDto): ProductSaveReq => ({
  code,
  name,
  unit,
  price,
  status,
});

export default function UpdatePage({ product }: { product: ProductDto }) {
  const products = useApiService(ProductService);
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const detail = href(['product', product.id, 'detail']);
  const record = useRecordForm({
    id: 'product-update',
    initial: () => saveReq(product),
    save: (value) => products.update(product.id, value),
    onSaved() {
      notify.success('Đã cập nhật sản phẩm.');
      go(detail, { replace: true });
    },
  });
  const { host, saving, submit } = record;
  return (
    <SdPageForm
      title={'Cập nhật sản phẩm #' + product.code}
      backLink={detail}
      headerRight={
        <div className="sd-pattern-actions">
          <SdButton title="Hủy" type="outline" autoId="product-cancel" onClick={() => go(detail)} />
          <SdButton
            title="Lưu"
            prefixIcon="save"
            type="fill"
            color="primary"
            autoId="product-save"
            loading={saving}
            onClick={() => void submit()}
          />
        </div>
      }
    >
      <div ref={host} className="sd-pattern-stack">
        <GeneralInformationForm record={record} editing />
      </div>
    </SdPageForm>
  );
}
```

Dòng hàng nhập trực tiếp: các dòng, thành tiền, tổng và việc điền đơn giá khi chọn sản phẩm nằm trong một hook dùng chung cho hai cách dựng bảng bên dưới:

<!-- @source features/order/components/use-order-lines.ts -->
```ts
import { useApiService } from '../../../core/pattern-runtime.js';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { ProductService } from '../../product/services/product.service.js';
import type { OrderLineDto } from '../services/order.model.js';
import type { OrderFormValue } from './order-form.js';

/** A line while the user edits it. `key` stays with the line when others are removed. */
export interface OrderLineValue {
  readonly key: string;
  readonly productId: string | null;
  readonly quantity: number | null;
  readonly unitPrice: number | null;
}

let made = 0;
const newKey = () => 'line-' + ++made;
export const emptyLine = (): OrderLineValue => ({
  key: newKey(),
  productId: null,
  quantity: 1,
  unitPrice: 0,
});
export const lineOf = (line: OrderLineDto): OrderLineValue => ({ ...line, key: newKey() });

export const lineAmount = ({ quantity, unitPrice }: OrderLineValue) => (quantity ?? 0) * (unitPrice ?? 0);

/** The lines of an order: adding, removing and changing them. `LinesForm` and `LinesTableForm` only draw them. */
export function useOrderLines({ draft, clearErrors }: RecordForm<OrderFormValue>) {
  const products = useApiService(ProductService);
  const { value, patch } = draft;
  const { lines } = value;
  const change = (
    key: string,
    fields: Partial<OrderLineValue> | ((line: OrderLineValue) => Partial<OrderLineValue>),
  ) =>
    patch((old) => ({
      lines: old.lines.map((line) =>
        line.key === key ? { ...line, ...(typeof fields === 'function' ? fields(line) : fields) } : line,
      ),
    }));
  return {
    lines,
    total: lines.reduce((sum, line) => sum + lineAmount(line), 0),
    change,
    add: () => patch((old) => ({ lines: [...old.lines, emptyLine()] })),
    remove(key: string) {
      // The API names a line by its place. The places move now.
      clearErrors();
      patch((old) => ({ lines: old.lines.filter((line) => line.key !== key) }));
    },
    /** Choosing a product fills in its price of today. */
    async pick(key: string, productId: string | null) {
      change(key, { productId });
      if (!productId) return;
      try {
        const { price } = await products.cachedDetail(productId);
        // The user may have chosen another product meanwhile.
        change(key, (line) => (line.productId === productId ? { unitPrice: price } : {}));
      } catch {
        // The price stays as it is. The user can type it.
      }
    },
  };
}
```

Bảng dựng bằng `<table>`: field trong ô dùng `size="sm"` và `hideInlineError`, mọi ô căn giữa theo chiều dọc, lỗi là icon kèm tooltip trên đúng ô nên dòng không cao thêm:

<!-- @source features/order/components/lines-form.tsx -->
```tsx
import { SdButton } from '@sdcorejs/react/components/button';
import { SdSection } from '@sdcorejs/react/components/section';
import { useSdFormat } from '@sdcorejs/react/pipes';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { LineNumber, LineProduct, Star } from './line-fields.js';
import type { OrderFormValue } from './order-form.js';
import { lineAmount, useOrderLines } from './use-order-lines.js';

/**
 * The lines of an order in a plain `<table>`, edited in place. Choosing a product fills in the price; the amount and the
 * total follow. `LinesTableForm` draws the same lines with `SdTable`.
 */
export function LinesForm({ record }: { record: RecordForm<OrderFormValue> }) {
  const lines = useOrderLines(record);
  const { number } = useSdFormat();
  return (
    <SdSection
      title="Dòng hàng"
      headerRight={
        <SdButton
          title="Thêm dòng"
          prefixIcon="add"
          type="text"
          autoId="order-line-add"
          onClick={lines.add}
        />
      }
    >
      <div className="sd-pattern-lines">
        <table>
          <colgroup>
            <col />
            <col className="sd-pattern-lines__quantity" />
            <col className="sd-pattern-lines__money" />
            <col className="sd-pattern-lines__money" />
            <col className="sd-pattern-lines__action" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">
                Sản phẩm <Star />
              </th>
              <th scope="col" data-number="">
                Số lượng <Star />
              </th>
              <th scope="col" data-number="">
                Đơn giá (₫) <Star />
              </th>
              <th scope="col" data-number="">
                Thành tiền (₫)
              </th>
              <th scope="col">
                <span className="sd-pattern-hidden">Xóa dòng</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.lines.map((line, index) => {
              const field = { record, actions: lines, line, index };
              return (
                <tr key={line.key} data-line={index}>
                  <td>
                    <LineProduct {...field} />
                  </td>
                  <td>
                    <LineNumber {...field} field="quantity" />
                  </td>
                  <td>
                    <LineNumber {...field} field="unitPrice" />
                  </td>
                  <td data-number="" data-autoid={`order-line-${index}-amount`}>
                    {number(lineAmount(line), 0)}
                  </td>
                  <td>
                    <SdButton
                      prefixIcon="delete"
                      type="text"
                      color="error"
                      size="sm"
                      tooltip="Xóa dòng"
                      autoId={`order-line-${index}-remove`}
                      disabled={lines.lines.length === 1}
                      onClick={() => lines.remove(line.key)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={3} data-number="">
                Tổng tiền (₫)
              </th>
              <td data-number="" data-autoid="order-total">
                <strong>{number(lines.total, 0)}</strong>
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </SdSection>
  );
}
```

Cùng dòng hàng dựng bằng `SdTable` (`/pattern/order/create?lines=table`): nút thêm dòng ở header cột thao tác (`command.header`), xóa dòng là command của bảng, số dòng và tổng tiền dưới bảng:

<!-- @source features/order/components/lines-table-form.tsx -->
```tsx
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdSection } from '@sdcorejs/react/components/section';
import { SdTable, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table';
import { useSdFormat } from '@sdcorejs/react/pipes';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { LineNumber, LineProduct, Star, type LineFieldProps } from './line-fields.js';
import type { OrderFormValue } from './order-form.js';
import { lineAmount, useOrderLines, type OrderLineValue } from './use-order-lines.js';

/** A row only says which line it is. Its cells read the rest. */
interface Row extends Pick<OrderLineValue, 'key'> {
  productId?: string;
  quantity?: number;
  unitPrice?: number;
  amount?: number;
}
type Actions = ReturnType<typeof useOrderLines>;

/**
 * The table keeps its option for as long as the form is open. Its cells read the lines from here, so typing in one field
 * does not read the table again.
 */
const LinesContext = createContext<{ record: RecordForm<OrderFormValue>; actions: Actions } | null>(null);

function Cell({ id, children }: { id: string; children: (field: LineFieldProps) => ReactNode }) {
  const context = useContext(LinesContext);
  const index = context?.actions.lines.findIndex(({ key }) => key === id) ?? -1;
  const line = context?.actions.lines[index];
  return context && line ? children({ ...context, line, index }) : null;
}
function Amount({ line, index }: LineFieldProps) {
  const { number } = useSdFormat();
  return <strong data-autoid={`order-line-${index}-amount`}>{number(lineAmount(line), 0)}</strong>;
}
function Add() {
  const context = useContext(LinesContext);
  return (
    <SdButton
      tooltip="Thêm dòng"
      prefixIcon="add"
      size="sm"
      type="light"
      color="primary"
      autoId="order-line-add"
      onClick={() => context?.actions.add()}
    />
  );
}
const required = (title: string) => ({
  title,
  templateRef: () => (
    <>
      {title} <Star />
    </>
  ),
});

/**
 * The lines of an order in an `SdTable`: local, without pages and without filters. The button that adds a line is in the
 * header of the last column, above the buttons that remove one.
 */
export function LinesTableForm({ record }: { record: RecordForm<OrderFormValue> }) {
  const actions = useOrderLines(record);
  const { number } = useSdFormat();
  const table = useRef<SdTableRef<Row>>(null);
  const { lines } = actions;
  const keys = lines.map(({ key }) => key).join();
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });
  const drawn = useRef(keys);
  useEffect(() => {
    if (drawn.current === keys) return;
    drawn.current = keys;
    table.current?.reload();
  }, [keys]);

  const option = useMemo<SdTableOption<Row>>(
    () => ({
      type: 'local',
      items: () => latest.current.lines.map(({ key }) => ({ key })),
      rowKey: 'key',
      filter: { disabled: true },
      paginate: { hidden: true, pageSize: 200 },
      reload: { visible: false },
      config: { visible: false },
      columns: [
        {
          field: 'productId',
          title: required('Sản phẩm'),
          type: 'string',
          minWidth: '180px',
          cell: {
            templateRef: ({ item }) => <Cell id={item.key}>{(field) => <LineProduct {...field} />}</Cell>,
          },
        },
        {
          field: 'quantity',
          title: required('Số lượng'),
          type: 'number',
          width: '96px',
          cell: {
            templateRef: ({ item }) => (
              <Cell id={item.key}>{(field) => <LineNumber {...field} field="quantity" />}</Cell>
            ),
          },
        },
        {
          field: 'unitPrice',
          title: required('Đơn giá (₫)'),
          type: 'number',
          width: '128px',
          cell: {
            templateRef: ({ item }) => (
              <Cell id={item.key}>{(field) => <LineNumber {...field} field="unitPrice" />}</Cell>
            ),
          },
        },
        {
          field: 'amount',
          title: 'Thành tiền (₫)',
          type: 'number',
          width: '128px',
          cell: { templateRef: ({ item }) => <Cell id={item.key}>{(field) => <Amount {...field} />}</Cell> },
        },
      ],
      command: {
        header: () => <Add />,
        commands: [
          {
            title: 'Xóa dòng',
            icon: 'delete',
            color: 'error',
            disabled: () => latest.current.lines.length === 1,
            click: ({ key }) => latest.current.remove(key),
          },
        ],
      },
    }),
    [],
  );
  const shared = useMemo(() => ({ record, actions }), [record, actions]);
  return (
    <SdSection title="Dòng hàng">
      <LinesContext value={shared}>
        <SdTable ref={table} autoId="order-lines" option={option} />
      </LinesContext>
      <div className="sd-pattern-lines__summary">
        <span>{lines.length + ' dòng hàng'}</span>
        <strong>
          Tổng tiền: <span data-autoid="order-total">{number(actions.total, 0)}</span> ₫
        </strong>
      </div>
    </SdSection>
  );
}
```

## Quy tắc

- MUST đặt Hủy (outline) và nút lưu (fill, primary) ở `headerRight` của `SdPageForm` (E3); không lặp nút lưu ở cuối thân.
- SHOULD cho nút lưu icon `save`; trang tạo ghi rõ hành động ("Tạo đơn hàng"), trang cập nhật ghi "Lưu".
- MUST đặt title "Tạo mới <entity>" hoặc "Cập nhật <entity> #<mã>" (E5).
- MUST bảo vệ thay đổi chưa lưu bằng `useSdUnsavedChanges` (`useRecordForm` đã gọi). Gõ rồi sửa về như cũ không bị hỏi; đóng tab trình duyệt khi còn thay đổi có hộp thoại của trình duyệt.
- MUST kiểm tra khi rời field và khi bấm Lưu (`form.markAllAsTouched()`); lưu lỗi thì focus field lỗi đầu tiên (E13).
- MUST gắn lỗi theo field của API vào đúng field (`inlineError`), giữ nguyên dữ liệu đã nhập; field đổi giá trị thì bỏ lỗi cũ của nó.
- MUST ghi nhận giá trị vừa lưu (`draft.saved(value)`) trước khi điều hướng, sang chi tiết với `replace: true` để Back không quay lại form tạo mới.
- MUST giữ giá trị của form ở một chỗ (`useRecordForm`); component `-form` không có state riêng cho giá trị.
- MUST dùng `size="sm"` và `hideInlineError` cho field trong ô của bảng dòng, dù bảng là `<table>` hay `SdTable`; field trong ô không có label nhìn thấy được nên phải có `aria-label`, cột bắt buộc có `*` màu error sau title.
- MUST đặt `key` cho mỗi dòng bằng ID của dòng, không bằng vị trí: xóa dòng giữa không làm giá trị của dòng dưới nhảy lên.
- SHOULD dùng `toc` khi form có từ ba nhóm trở lên; mục lục lấy các `SdSection` có title, cả section nằm trong component `-form` con.
- SHOULD giữ bản ghi một dòng (cài đặt) ở lại trang sau khi lưu: giá trị vừa lưu thành mốc so sánh mới, footer báo trạng thái lưu.

## Lỗi hay gặp

- Coi mọi lần gõ là thay đổi: gõ rồi xóa vẫn bị hỏi khi rời trang. So giá trị hiện tại với giá trị đã lưu.
- Bắt mọi lỗi lưu rồi báo chung "Không thể lưu": lỗi theo field của API mất chỗ hiện.
- Điều hướng sau khi lưu mà chưa ghi nhận giá trị đã lưu: người dùng bị hỏi "Rời trang khi chưa lưu?" ngay sau khi lưu xong.
- Bấm Lưu liên tiếp tạo hai request: chặn bằng cờ trong hàm lưu và trạng thái `loading` của nút.
- Đọc `form.invalid` khi vẽ để khóa nút Lưu: `SdForm` không báo cho component khi field đổi. Để nút luôn bấm được, kiểm tra trong hàm lưu.
- Để field trong ô bảng ở cỡ `md` và lỗi hiện dưới field: ô số và select cao khác nhau, dòng có lỗi cao hơn các dòng khác, cột thành tiền và nút xóa lệch dòng.
