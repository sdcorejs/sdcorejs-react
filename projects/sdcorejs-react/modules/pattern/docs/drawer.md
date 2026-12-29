# Drawer

Xem, tạo, cập nhật ngay trên danh sách: `SdSideDrawer` được dựng khi mở trên màn đang hiện, không đổi URL. Mẫu: `/pattern/customer` (chi tiết, tạo, cập nhật; cập nhật cũng mở từ hồ sơ 360°), `/pattern/category` (tạo danh mục gốc và danh mục con, cập nhật).

## Khi nào dùng / khi nào không

- Dùng khi người dùng cần giữ ngữ cảnh danh sách: xem nhanh, sửa vài field, tạo bản ghi con.
- Nhiều tab, bảng quan hệ lớn, form nhiều bước hoặc rộng hơn 800px: dùng trang ([detail](detail.md), [form](form.md)). Trang là route con, có URL riêng.
- Chi tiết cần link chia sẻ được: làm trang chi tiết (route con). `/pattern/order` cho trang đó hiện trong drawer bằng `SdPageList detail="drawer"` ([list](list.md)); đó là trang chi tiết đổi cách hiện, không phải drawer của pattern này.

## Code mẫu

Màn danh sách giữ drawer đang mở trong một state và chỉ dựng drawer khi có; mỗi lần mở là một drawer mới, đóng thì gỡ khỏi màn. Chi tiết sang cập nhật thay drawer này bằng drawer kia:

<!-- @source features/customer/pages/list.page.tsx -->
```tsx
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Filter } from '@sdcorejs/utils/models';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdTable, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table';
import { SdPageList } from '@sdcorejs/react/modules/layout';
import { SdPermission, useSdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { ReloadAfterChanges } from '../../../services/record-changes.js';
import { CreateDrawer } from '../components/create-drawer.js';
import { DetailDrawer } from '../components/detail-drawer.js';
import { SummaryCards } from '../components/summary-cards.js';
import { UpdateDrawer } from '../components/update-drawer.js';
import {
  CUSTOMER_STATUS_OPTIONS,
  CUSTOMER_TYPE_OPTIONS,
  customerStatusBadge,
  type CustomerCounts,
  type CustomerDto,
  type CustomerSegment,
  type CustomerStatus,
} from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';

/** What the chosen score card asks for. */
const SEGMENT_FILTER: Readonly<Record<CustomerSegment, Filter<CustomerDto>>> = {
  individual: { field: 'type', operator: 'EQUAL', data: 'individual' },
  business: { field: 'type', operator: 'EQUAL', data: 'business' },
  vip: { field: 'tier', operator: 'EQUAL', data: 'vip' },
};

/** The drawer over the list. */
type CustomerDrawer =
  { readonly type: 'create' } | { readonly type: 'detail' | 'update'; readonly id: string };

/**
 * The list of customers. Detail, create and update open in a drawer and leave the address alone. `child` is the 360°
 * profile or the sheet, in the place of the list.
 */
export default function ListPage({ child }: { child: ReactNode }) {
  const customers = useApiService(CustomerService);
  const { hasPermission } = useSdPermission();
  const { href, go } = usePatternRouter();
  const table = useRef<SdTableRef<CustomerDto>>(null);
  const [segment, setSegment] = useState<CustomerSegment | null>(null);
  const [counts, setCounts] = useState<CustomerCounts | null>(null);
  const [drawer, setDrawer] = useState<CustomerDrawer | null>(null);
  const canOpenDetail = hasPermission('PATTERN_CUSTOMER_R_DETAIL');
  // The update takes the place of the detail, so the list keeps who opened the first of them.
  const opener = useRef<HTMLElement>(null);

  // The option stays the same for another group, so the table keeps its filters and its page size.
  const chosen = useRef(segment);
  useEffect(() => {
    if (chosen.current === segment) return;
    chosen.current = segment;
    table.current?.reloadFirstPage();
  }, [segment]);

  const option = useMemo<SdTableOption<CustomerDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items(_, req) {
        const filters = req.filters ?? [];
        // The numbers on the cards follow the filters of the table, without the chosen group.
        customers.counts(filters).then(setCounts, () => undefined);
        return customers.list({
          ...req,
          filters: chosen.current ? [...filters, SEGMENT_FILTER[chosen.current]] : filters,
        });
      },
      sort: { enable: true },
      filter: {
        search: {
          containFields: ['code', 'name', 'phone'],
          placeholder: 'Tìm theo mã, tên hoặc số điện thoại',
        },
      },
      columns: [
        {
          field: 'code',
          title: 'Mã khách hàng',
          type: 'string',
          width: '150px',
          sortable: true,
          cell: {
            templateRef: ({ item }) =>
              canOpenDetail ? (
                <button
                  type="button"
                  className="sd-pattern-link"
                  onClick={(event) => {
                    opener.current = event.currentTarget;
                    setDrawer({ type: 'detail', id: item.id });
                  }}
                >
                  {item.code}
                </button>
              ) : (
                item.code
              ),
          },
        },
        { field: 'name', title: 'Tên khách hàng', type: 'string', minWidth: '220px', sortable: true },
        {
          field: 'type',
          title: 'Loại',
          type: 'values',
          width: '140px',
          option: { items: CUSTOMER_TYPE_OPTIONS, valueField: 'id', displayField: 'name' },
          // The score cards filter by type. A field has one place to filter.
          filter: { disabled: true },
        },
        { field: 'phone', title: 'Điện thoại', type: 'string', width: '140px' },
        { field: 'email', title: 'Email', type: 'string', minWidth: '200px' },
        { field: 'debt', title: 'Công nợ (₫)', type: 'number', width: '150px', sortable: true },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          width: '170px',
          option: { items: CUSTOMER_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => customerStatusBadge(status as CustomerStatus),
        },
      ],
    }),
    [customers, canOpenDetail],
  );

  const close = () => setDrawer(null);
  return (
    <>
      <SdPageList
        title="Khách hàng"
        description="Khách cá nhân và doanh nghiệp đang giao dịch."
        child={child}
        headerRight={
          <SdPermission permission="PATTERN_CUSTOMER_C_CREATE">
            <SdButton
              title="Tạo khách hàng"
              prefixIcon="add"
              type="fill"
              color="primary"
              autoId="customer-create"
              onClick={() => setDrawer({ type: 'create' })}
            />
          </SdPermission>
        }
      >
        {/* The list reads again after a save, once the drawer is gone. */}
        <ReloadAfterChanges changes={customers.changes} table={table} waits={!!drawer} />
        <SummaryCards counts={counts} segment={segment} onSegmentChange={setSegment} />
        <SdTable ref={table} autoId="customer-list" option={option} />
      </SdPageList>
      {drawer?.type === 'create' && <CreateDrawer onClosed={close} />}
      {drawer?.type === 'detail' && (
        <DetailDrawer
          id={drawer.id}
          onUpdate={() => setDrawer({ type: 'update', id: drawer.id })}
          onProfile={() => {
            close();
            go(href(['customer', drawer.id, '360']));
          }}
          onClosed={close}
        />
      )}
      {drawer?.type === 'update' && (
        <UpdateDrawer
          id={drawer.id}
          onClosed={() => {
            close();
            opener.current?.focus();
          }}
        />
      )}
    </>
  );
}
```

Chi tiết trong drawer: nhận `id`, tự tải bằng `detail(id)` và hiện trạng thái tải, lỗi bằng `SdDataState`; footer có Hồ sơ 360° và Cập nhật, Xóa là icon đỏ cạnh X, chỉ đóng bằng X:

<!-- @source features/customer/components/detail-drawer.tsx -->
```tsx
import { useState } from 'react';
import { SdBadge } from '@sdcorejs/react/components/badge';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdSideDrawer } from '@sdcorejs/react/components/side-drawer';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RECORD_TIMEOUT } from '../../../core/routing/pattern-record.js';
import { apiErrorMessage, recordFailure } from '../../../utils/api-error.js';
import { useResource } from '../../../utils/use-resource.js';
import { customerStatusBadge, customerTypeName } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { CustomerView } from './customer-view.js';

export interface DetailDrawerProps {
  id: string;
  /** The list shows the drawer that updates in place of this one, so two never lie over each other. */
  onUpdate: () => void;
  /** The list closes this drawer and opens the page of the profile. */
  onProfile: () => void;
  onClosed: () => void;
}

/**
 * The details of a customer in a drawer over the list. It opens at once and reads the record itself, not the row of the
 * table. Deleting is rare and cannot be undone: a red icon in the header, next to the close button. The footer has what
 * is used often. There is no button to close: the header has one.
 */
export function DetailDrawer({ id, onUpdate, onProfile, onClosed }: DetailDrawerProps) {
  const customers = useApiService(CustomerService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const [open, setOpen] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const {
    state,
    value: customer,
    error,
    reload,
  } = useResource(id, (signal) => customers.detail(id, { signal, timeout: RECORD_TIMEOUT }));

  const failure = recordFailure(error);

  async function remove() {
    if (!customer) return;
    try {
      await confirm.confirm(`Xóa khách hàng ${customer.name}? Thao tác không hoàn tác được.`, {
        title: 'Xóa khách hàng',
        yesTitle: 'Xóa',
        noTitle: 'Không xóa',
        yesButtonColor: 'error',
      });
    } catch {
      return;
    }
    setDeleting(true);
    try {
      await customers.delete(customer.id);
      notify.success(`Đã xóa khách hàng ${customer.name}.`);
      setOpen(false);
    } catch (error) {
      notify.error(apiErrorMessage(error, 'Không xóa được khách hàng.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <SdSideDrawer
      open={open}
      onOpenChange={setOpen}
      width="600px"
      autoId="customer-detail"
      title="Chi tiết khách hàng"
      headerLeft={
        customer && (
          <div className="sd-pattern-two-lines">
            <span className="sd-pattern-actions">
              <span>{`Chi tiết khách hàng #${customer.code}`}</span>
              <SdBadge {...customerStatusBadge(customer.status)} />
            </span>
            <small>{`${customerTypeName(customer.type)} · ${customer.phone}`}</small>
          </div>
        )
      }
      headerRight={
        <SdPermission permission="PATTERN_CUSTOMER_D_DELETE">
          <SdButton
            prefixIcon="delete"
            tooltip="Xóa khách hàng"
            type="text"
            color="error"
            autoId="customer-delete"
            disabled={!customer}
            loading={deleting}
            onClick={() => void remove()}
          />
        </SdPermission>
      }
      onClosed={onClosed}
      footer={
        <>
          <SdButton
            title="Hồ sơ 360°"
            prefixIcon="contact_page"
            type="outline"
            autoId="customer-profile"
            disabled={!customer}
            onClick={onProfile}
          />
          <SdPermission permission="PATTERN_CUSTOMER_U_UPDATE">
            <SdButton
              title="Cập nhật khách hàng"
              prefixIcon="edit"
              type="fill"
              color="primary"
              autoId="customer-update"
              disabled={!customer}
              onClick={onUpdate}
            />
          </SdPermission>
        </>
      }
    >
      <SdDataState
        state={state === 'ready' ? 'success' : state === 'error' ? failure : 'loading'}
        retryable={failure === 'error'}
        onRetry={reload}
      >
        {customer && <CustomerView customer={customer} />}
      </SdDataState>
    </SdSideDrawer>
  );
}
```

Cập nhật trong drawer: `useFormDrawer` hỏi trước khi bỏ thay đổi, lưu xong báo `onSaved` rồi đóng drawer, danh sách tải lại, focus trở về dòng:

<!-- @source features/customer/components/update-drawer.tsx -->
```tsx
import { SdButton } from '@sdcorejs/react/components/button';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdSideDrawer } from '@sdcorejs/react/components/side-drawer';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RECORD_TIMEOUT } from '../../../core/routing/pattern-record.js';
import { useFormDrawer } from '../../../utils/use-form-drawer.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { useResource } from '../../../utils/use-resource.js';
import type { CustomerDto } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { CustomerForm, customerFormValue, customerSaveReq, EMPTY_CUSTOMER } from './customer-form.js';

export interface UpdateDrawerProps {
  id: string;
  /** The record that the save returned. The page that shows the customer takes it over. */
  onSaved?: (customer: CustomerDto) => void;
  onClosed: () => void;
}

/**
 * Updates a customer in a drawer, over the list or the 360° profile. It opens at once and reads the record itself, not
 * the row of the table. The focus goes back to where the drawer was opened.
 */
export function UpdateDrawer({ id, onSaved, onClosed }: UpdateDrawerProps) {
  const customers = useApiService(CustomerService);
  const notify = useSdNotify();
  const record = useRecordForm({
    id: 'customer-update',
    initial: EMPTY_CUSTOMER,
    save: (value) => customers.update(id, customerSaveReq(value)),
    onSaved(customer) {
      notify.success('Đã cập nhật khách hàng.');
      onSaved?.(customer);
      close();
    },
  });
  const { reset } = record.draft;
  const { state, value, reload } = useResource(id, async (signal) => {
    const customer = await customers.detail(id, { signal, timeout: RECORD_TIMEOUT });
    reset(customerFormValue(customer));
    return customer;
  });
  const { drawer, close } = useFormDrawer({ dirty: record.draft.dirty, saving: record.saving });
  return (
    <SdSideDrawer
      {...drawer}
      title={'Cập nhật khách hàng' + (value ? ' #' + value.code : '')}
      width="600px"
      autoId="customer-update"
      onClosed={onClosed}
      footer={
        <SdButton
          title="Lưu"
          prefixIcon="save"
          type="fill"
          color="primary"
          autoId="customer-save"
          disabled={!value}
          loading={record.saving}
          onClick={() => void record.submit()}
        />
      }
    >
      <SdDataState state={state === 'ready' ? 'success' : state} retryable onRetry={reload}>
        {value && <CustomerForm record={record} />}
      </SdDataState>
    </SdSideDrawer>
  );
}
```

Form ba nhóm, nhóm còn lỗi có `SdInform` cảnh báo ngay trong nhóm:

<!-- @source features/customer/components/customer-form.tsx -->
```tsx
import type { ReactNode } from 'react';
import { SdInform } from '@sdcorejs/react/components/inform';
import { SdSection } from '@sdcorejs/react/components/section';
import { SdInput } from '@sdcorejs/react/forms/input';
import { SdSwitch } from '@sdcorejs/react/forms/switch';
import { SdTextarea } from '@sdcorejs/react/forms/textarea';
import type { RecordForm } from '../../../utils/use-record-form.js';
import type { CustomerDto, CustomerSaveReq, CustomerType } from '../services/customer.model.js';
import { CustomerTypeSelect } from './customer-type-select.js';

/** What the form shows. VIP and active are switches here, and text in the request. */
export interface CustomerFormValue {
  readonly name: string;
  readonly type: CustomerType;
  readonly taxCode: string;
  readonly vip: boolean;
  readonly email: string;
  readonly phone: string;
  readonly address: string;
  readonly active: boolean;
  readonly note: string;
}

export const EMPTY_CUSTOMER: CustomerFormValue = {
  name: '',
  type: 'individual',
  taxCode: '',
  vip: false,
  email: '',
  phone: '',
  address: '',
  active: true,
  note: '',
};

export const customerFormValue = (customer: CustomerDto): CustomerFormValue => ({
  name: customer.name,
  type: customer.type,
  taxCode: customer.taxCode ?? '',
  vip: customer.tier === 'vip',
  email: customer.email,
  phone: customer.phone,
  address: customer.address,
  active: customer.status === 'active',
  note: customer.note ?? '',
});

export const customerSaveReq = ({
  vip,
  active,
  taxCode,
  note,
  ...value
}: CustomerFormValue): CustomerSaveReq => ({
  ...value,
  tier: vip ? 'vip' : 'standard',
  status: active ? 'active' : 'inactive',
  // Only a business has a tax code.
  taxCode: value.type === 'business' ? taxCode : null,
  note: note || null,
});

interface GroupProps {
  title: string;
  /** Shown while a field of the group stops the save. */
  warning?: string;
  autoId?: string;
  children: ReactNode;
}
function Group({ title, warning, autoId, children }: GroupProps) {
  return (
    <SdSection title={title}>
      <div className="sd-pattern-fields">
        {warning && <SdInform warning description={warning} autoId={autoId} />}
        {children}
      </div>
    </SdSection>
  );
}

/** The customer form in three groups, for the drawers that create and update. */
export function CustomerForm({ record }: { record: RecordForm<CustomerFormValue> }) {
  const { form, draft, errors, wrong, host } = record;
  const { value, patch } = draft;
  const stops = (...fields: (keyof CustomerFormValue)[]) => fields.some((field) => wrong.includes(field));
  return (
    <div ref={host} className="sd-pattern-stack">
      <Group
        title="Thông tin chung"
        warning={stops('name', 'type', 'taxCode', 'vip') ? 'Kiểm tra tên và loại khách hàng.' : undefined}
        autoId="customer-general-warning"
      >
        <SdInput
          form={form}
          name="name"
          label="Tên khách hàng"
          autoId="customer-name"
          model={value.name}
          onModelChange={(name) => patch({ name: name ?? '' })}
          inlineError={errors['name']}
          maxlength={120}
          required
        />
        <CustomerTypeSelect form={form} model={value.type} onModelChange={(type) => patch({ type })} />
        {value.type === 'business' && (
          <SdInput
            form={form}
            name="taxCode"
            label="Mã số thuế"
            autoId="customer-tax-code"
            model={value.taxCode}
            onModelChange={(taxCode) => patch({ taxCode: taxCode ?? '' })}
            inlineError={errors['taxCode']}
            maxlength={14}
            required
          />
        )}
        <SdSwitch
          form={form}
          name="vip"
          label="Khách VIP"
          model={value.vip}
          onModelChange={(vip) => patch({ vip: !!vip })}
        />
      </Group>
      <Group
        title="Liên hệ"
        warning={stops('email', 'phone', 'address') ? 'Kiểm tra email và số điện thoại.' : undefined}
        autoId="customer-contact-warning"
      >
        <SdInput
          form={form}
          name="email"
          label="Email"
          autoId="customer-email"
          model={value.email}
          onModelChange={(email) => patch({ email: email ?? '' })}
          inlineError={errors['email']}
          pattern="EMAIL"
          required
        />
        <SdInput
          form={form}
          name="phone"
          label="Điện thoại"
          autoId="customer-phone"
          model={value.phone}
          onModelChange={(phone) => patch({ phone: phone ?? '' })}
          inlineError={errors['phone']}
          maxlength={15}
          required
        />
        <SdInput
          form={form}
          name="address"
          label="Địa chỉ"
          autoId="customer-address"
          model={value.address}
          onModelChange={(address) => patch({ address: address ?? '' })}
          maxlength={200}
        />
      </Group>
      <Group title="Khác">
        <SdSwitch
          form={form}
          name="active"
          label="Đang hoạt động"
          model={value.active}
          onModelChange={(active) => patch({ active: !!active })}
        />
        <SdTextarea
          form={form}
          name="note"
          label="Ghi chú"
          model={value.note}
          onModelChange={(note) => patch({ note: note ?? '' })}
          maxlength={500}
        />
      </Group>
    </div>
  );
}
```

Drawer không có route; chỉ hồ sơ 360° (trang) là route con. Mỗi form khai báo thay đổi chưa lưu bằng `useSdUnsavedChanges`, nên Back của trình duyệt lúc drawer còn thay đổi vẫn hỏi:

<!-- @source features/customer/routes.tsx -->
```tsx
import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';
import { CustomerRecord } from './components/customer-record.js';

const ListPage = lazy(() => import('./pages/list.page.js'));
const ProfilePage = lazy(() => import('./pages/profile.page.js'));
const SheetPage = lazy(() => import('./pages/sheet.page.js'));

/**
 * Detail, create and update open in a drawer over the list, without an address of their own. The 360° profile and the
 * sheet are pages in the place of the list.
 */
export const routes: readonly PatternRoute[] = [
  {
    path: '',
    permission: 'PATTERN_CUSTOMER_R_LIST',
    render: ({ child }) => <ListPage child={child} />,
    children: [
      {
        path: ':id/360',
        permission: 'PATTERN_CUSTOMER_R_DETAIL',
        render: ({ params: { id = '' } }) => (
          <CustomerRecord id={id}>
            {(customer, onSaved) => <ProfilePage key={id} customer={customer} onSaved={onSaved} />}
          </CustomerRecord>
        ),
      },
      {
        path: ':id/sheet',
        permission: 'PATTERN_CUSTOMER_R_DETAIL',
        render: ({ params: { id = '' } }) => (
          <CustomerRecord id={id}>
            {(customer, onSaved) => <SheetPage key={id} customer={customer} onSaved={onSaved} />}
          </CustomerRecord>
        ),
      },
    ],
  },
];
```

## Quy tắc

- MUST dựng drawer theo một state của màn (`drawer && <UpdateDrawer … />`); drawer không có route và không đổi URL. `onClosed` chạy khi drawer đã đóng hẳn, màn đặt state về `null` để gỡ drawer.
- MUST truyền vào drawer `id` của bản ghi (hoặc dữ liệu tối thiểu cho bản ghi con, như danh mục cha); drawer tự tải bằng `detail(id)` và hiện tải, lỗi bằng `SdDataState` có thử lại. Không dùng object của dòng làm dữ liệu chi tiết.
- MUST chỉ đóng bằng X, Esc, backdrop (E4); không có nút Đóng hay Hủy thường trực.
- MUST vô hiệu các nút ở `footer` khi chưa tải được bản ghi, và nói rõ không tìm thấy (404) hay không có quyền (403), không gộp thành một lỗi chung.
- MUST đi qua `beforeClose` cho mọi đường đóng khi còn thay đổi (`useFormDrawer`). Sau khi lưu thì đóng bằng `close()`, không hỏi.
- MUST đặt tác vụ thường dùng ở `footer`: nút chính (`fill`, có icon) ở ngoài cùng bên phải, nút phụ (`outline`) bên trái nó. Mở màn khác (Hồ sơ 360°) cũng là nút, không phải link.
- MUST đặt tác vụ phá hủy ít dùng (Xóa) ở `headerRight`, cạnh X: nút chỉ có icon màu đỏ (`type="text"`, `color="error"`) với `tooltip` làm tên, và vẫn hỏi xác nhận (E13).
- MUST chuyển chi tiết sang cập nhật bằng cách thay drawer trong cùng state: mỗi lúc chỉ một drawer.
- MUST chỉ tải lại danh sách khi lưu thành công, sau khi drawer đã đóng; `SdSideDrawer` trả focus về phần tử đã mở drawer.
- SHOULD dùng bề rộng 600px cho chi tiết và form thường, 480px cho nội dung ngắn, tối đa 800px (E9).
- SHOULD tách `detail-drawer`, `create-drawer`, `update-drawer`; dùng chung `-form`/`-view`, không gộp ba chế độ vào một drawer.

## Lỗi hay gặp

- Đặt drawer làm route con (`create`, `:id/update`): mỗi lần mở đổi URL, Back của trình duyệt mở lại form đã đóng, link dẫn thẳng vào form mất ngữ cảnh danh sách.
- Giữ drawer luôn trên màn rồi đổi `open`: form còn giá trị của lần mở trước. Dựng lại mỗi lần mở.
- Gỡ drawer ngay trong `onOpenChange`: drawer biến mất không có hiệu ứng và không trả focus. Chờ `onClosed`.
- Mở chồng drawer cập nhật lên drawer chi tiết: hai lớp backdrop, Esc chỉ đóng một lớp.
- Tải lại danh sách mỗi lần đóng drawer: mất vị trí cuộn và lựa chọn dù không có gì thay đổi.
