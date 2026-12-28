# Header actions

Nút ở header của trang và tác vụ trên dòng, trên thanh chọn nhiều. Mẫu: `/pattern/product` (menu Nhập/Xuất + Tạo mới), `/pattern/order/:id/detail` (tác vụ theo trạng thái duyệt), `/pattern/order` (tác vụ hàng loạt), `/pattern/category` (thao tác theo dòng).

## Khi nào dùng / khi nào không

- Header chứa tác vụ của cả trang: tạo mới, nhập, xuất, cập nhật bản ghi, tác vụ trạng thái.
- Tác vụ của một dòng: `command` của `SdTable`; của nhiều dòng đã chọn: `selector.actions`.

## Code mẫu

Nút chính `type="fill"` ngoài cùng bên phải của `headerRight`; menu là `SdButton` có các `SdButtonItem` bên trong:

<!-- @source features/product/pages/list.page.tsx -->
```tsx
import { useMemo, useRef, type ReactNode } from 'react';
import { SdButton, SdButtonItem } from '@sdcorejs/react/components/button';
import { SdTable, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table';
import { SdHref } from '@sdcorejs/react/directives';
import { SdPageList } from '@sdcorejs/react/modules/layout';
import { SdPermission, useSdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { ReloadAfterChanges } from '../../../services/record-changes.js';
import {
  PRODUCT_STATUS_OPTIONS,
  productStatusBadge,
  type ProductDto,
  type ProductStatus,
} from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

/** `child` is the page of a product, or the one that creates it. */
export default function ListPage({ child }: { child: ReactNode }) {
  const products = useApiService(ProductService);
  const { hasPermission } = useSdPermission();
  const { href, go } = usePatternRouter();
  const table = useRef<SdTableRef<ProductDto>>(null);
  const canOpenDetail = hasPermission('PATTERN_PRODUCT_R_DETAIL');

  const option = useMemo<SdTableOption<ProductDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items: (_, req) => products.list(req),
      sort: { enable: true },
      filter: {
        search: { containFields: ['code', 'name'], placeholder: 'Tìm theo mã hoặc tên sản phẩm' },
      },
      columns: [
        {
          field: 'code',
          title: 'Mã sản phẩm',
          type: 'string',
          width: '160px',
          sortable: true,
          cell: {
            templateRef: ({ item }) =>
              canOpenDetail ? (
                <SdHref url={href(['product', item.id, 'detail'])}>{item.code}</SdHref>
              ) : (
                item.code
              ),
          },
        },
        { field: 'name', title: 'Tên sản phẩm', type: 'string', minWidth: '240px', sortable: true },
        { field: 'unit', title: 'Đơn vị tính', type: 'string', width: '140px' },
        { field: 'price', title: 'Giá bán (₫)', type: 'number', width: '150px', sortable: true },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          width: '180px',
          option: { items: PRODUCT_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => productStatusBadge(status as ProductStatus),
        },
      ],
    }),
    [products, href, canOpenDetail],
  );

  return (
    <SdPageList
      title="Sản phẩm"
      description="Danh mục sản phẩm đang kinh doanh."
      child={child}
      headerRight={
        <div className="sd-pattern-actions">
          <SdPermission permission="PATTERN_PRODUCT_R_MENU">
            <SdButton title="Nhập/Xuất" suffixIcon="expand_more" type="outline" autoId="product-data-menu">
              {hasPermission('PATTERN_PRODUCT_C_IMPORT') && (
                <SdButtonItem prefixIcon="upload" onClick={() => go(href(['import']))}>
                  Nhập dữ liệu
                </SdButtonItem>
              )}
              {hasPermission('PATTERN_PRODUCT_R_EXPORT') && (
                <SdButtonItem prefixIcon="download" onClick={() => void table.current?.exportExcel()}>
                  Xuất dữ liệu
                </SdButtonItem>
              )}
            </SdButton>
          </SdPermission>
          <SdPermission permission="PATTERN_PRODUCT_C_CREATE">
            <SdButton
              title="Tạo mới"
              prefixIcon="add"
              type="fill"
              color="primary"
              autoId="product-create"
              onClick={() => go(href(['product', 'create']))}
            />
          </SdPermission>
        </div>
      }
    >
      <ReloadAfterChanges changes={products.changes} table={table} />
      <SdTable ref={table} autoId="product-list" option={option} />
    </SdPageList>
  );
}
```

Tác vụ theo quyền và trạng thái, xác nhận trước khi đổi trạng thái, Từ chối bắt buộc lý do:

<!-- @source features/order/components/order-actions.tsx -->
```tsx
import { useState } from 'react';
import { SdButton } from '@sdcorejs/react/components/button';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { canUpdateOrder, type OrderDto } from '../services/order.model.js';
import { OrderService } from '../services/order.service.js';

export interface OrderActionsProps {
  order: OrderDto;
  /** The order with its new status. */
  onChange: (order: OrderDto) => void;
}

const DONE = { submit: 'Đã gửi duyệt.', approve: 'Đã duyệt đơn.', reject: 'Đã từ chối đơn.' } as const;

/**
 * What the user may do with an order now. Each action asks first, and rejecting needs a reason. A failure leaves the
 * order as it is, to try again.
 */
export function OrderActions({ order, onChange }: OrderActionsProps) {
  const orders = useApiService(OrderService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const [pending, setPending] = useState(false);

  /** Returns the reason for a rejection. Throws when the user says no. */
  async function ask(action: keyof typeof DONE): Promise<string | undefined> {
    if (action === 'reject')
      return confirm.withInput(`Từ chối đơn ${order.code}. Lý do được gửi cho người lập đơn.`, {
        title: 'Từ chối đơn hàng',
        label: 'Lý do từ chối',
        required: true,
        maxlength: 200,
        yesTitle: 'Từ chối',
        noTitle: 'Không',
        yesButtonColor: 'warning',
      });
    const approves = action === 'approve';
    await confirm.confirm(approves ? `Duyệt đơn ${order.code}?` : `Gửi đơn ${order.code} cho người duyệt?`, {
      title: approves ? 'Duyệt đơn hàng' : 'Gửi duyệt',
      yesTitle: approves ? 'Duyệt' : 'Gửi duyệt',
      noTitle: 'Không',
    });
    return undefined;
  }

  async function act(action: keyof typeof DONE) {
    let reason: string | undefined;
    try {
      reason = await ask(action);
    } catch {
      return;
    }
    setPending(true);
    try {
      onChange(await orders.act(action, { id: order.id, reason }));
      notify.success(DONE[action]);
    } catch (error) {
      notify.error(apiErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {order.approval === 'submitted' && (
        <>
          <SdPermission permission="PATTERN_ORDER_U_REJECT">
            <SdButton
              title="Từ chối"
              prefixIcon="close"
              type="light"
              color="warning"
              autoId="order-reject"
              disabled={pending}
              onClick={() => void act('reject')}
            />
          </SdPermission>
          <SdPermission permission="PATTERN_ORDER_U_APPROVE">
            <SdButton
              title="Duyệt"
              prefixIcon="check"
              type="fill"
              color="success"
              autoId="order-approve"
              disabled={pending}
              onClick={() => void act('approve')}
            />
          </SdPermission>
        </>
      )}
      {canUpdateOrder(order) && (
        <>
          <SdPermission permission="PATTERN_ORDER_U_SUBMIT">
            <SdButton
              title="Gửi duyệt"
              prefixIcon="send"
              type="outline"
              autoId="order-submit"
              disabled={pending}
              onClick={() => void act('submit')}
            />
          </SdPermission>
          <SdPermission permission="PATTERN_ORDER_U_UPDATE">
            <SdButton
              title="Cập nhật đơn hàng"
              prefixIcon="edit"
              type="fill"
              color="primary"
              autoId="order-update"
              disabled={pending}
              onClick={() => go(href(['order', order.id, 'update']))}
            />
          </SdPermission>
        </>
      )}
    </>
  );
}
```

Tác vụ hàng loạt báo kết quả từng phần, giữ các dòng lỗi đang chọn, cho thử lại phần lỗi:

<!-- @source features/order/components/use-order-bulk.ts -->
```ts
import { useCallback, useState, type RefObject } from 'react';
import type { SdTableRef } from '@sdcorejs/react/components/table';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { useApiService } from '../../../core/pattern-runtime.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import type { OrderAction, OrderActionReq, OrderDto } from '../services/order.model.js';
import { OrderService } from '../services/order.service.js';
import type { OrderBulkSummary } from './bulk-result.js';

type Target = OrderActionReq & { readonly code: string };
interface Run {
  readonly action: OrderAction;
  readonly targets: readonly Target[];
  readonly summary: OrderBulkSummary;
}

/** The actions on the selected orders. Orders that succeed leave the selection, the others stay for another attempt. */
export function useOrderBulk(table: RefObject<SdTableRef<OrderDto> | null>) {
  const orders = useApiService(OrderService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const [last, setLast] = useState<Run | null>(null);

  const run = useCallback(
    async (action: OrderAction, targets: readonly Target[]) => {
      try {
        const { results } = await orders.bulk(
          action,
          targets.map(({ id, reason }) => ({ id, reason })),
        );
        const done = new Set(results.filter(({ ok }) => ok).map(({ id }) => id));
        setLast({
          action,
          targets,
          summary: {
            done: action === 'confirm' ? 'Đã xác nhận' : 'Đã hủy',
            total: results.length,
            failed: results
              .filter(({ ok }) => !ok)
              .map(({ id, message }) => ({
                id,
                code: targets.find((target) => target.id === id)?.code ?? id,
                message: message ?? 'Không thực hiện được.',
              })),
          },
        });
        const selected = table.current?.selectedItems ?? [];
        table.current?.select(
          selected.filter(({ id }) => done.has(id)),
          false,
        );
      } catch (error) {
        notify.error(apiErrorMessage(error));
      }
    },
    [orders, notify, table],
  );

  const confirmOrders = useCallback(
    async (items: readonly OrderDto[]) => {
      try {
        await confirm.confirm(`Xác nhận ${items.length} đơn hàng đã chọn? Đơn chuyển sang Đang giao.`, {
          title: 'Xác nhận đơn hàng',
          yesTitle: 'Xác nhận',
          noTitle: 'Không',
        });
      } catch {
        return;
      }
      await run(
        'confirm',
        items.map(({ id, code }) => ({ id, code })),
      );
    },
    [confirm, run],
  );

  const cancelOrders = useCallback(
    async (items: readonly OrderDto[]) => {
      let reason: string;
      try {
        reason = await confirm.withInput(
          `Hủy ${items.length} đơn hàng đã chọn. Lý do được ghi vào từng đơn.`,
          {
            title: 'Hủy đơn hàng',
            label: 'Lý do hủy',
            required: true,
            maxlength: 200,
            yesTitle: 'Hủy đơn',
            noTitle: 'Không hủy',
            yesButtonColor: 'error',
          },
        );
      } catch {
        return;
      }
      await run(
        'cancel',
        items.map(({ id, code }) => ({ id, code, reason })),
      );
    },
    [confirm, run],
  );

  function retryFailed() {
    if (!last) return;
    const failed = new Set(last.summary.failed.map(({ id }) => id));
    void run(
      last.action,
      last.targets.filter(({ id }) => failed.has(id)),
    );
  }

  return {
    result: last?.summary,
    dismiss: () => setLast(null),
    retryFailed,
    confirmOrders,
    cancelOrders,
  };
}
```

<!-- @source features/order/components/bulk-result.tsx -->
```tsx
import { SdInform } from '@sdcorejs/react/components/inform';

/** The answer to an action on several orders. */
export interface OrderBulkSummary {
  /** What happened, for example "Đã xác nhận". */
  readonly done: string;
  readonly total: number;
  readonly failed: readonly { readonly id: string; readonly code: string; readonly message: string }[];
}

export interface BulkResultProps {
  result: OrderBulkSummary;
  /** Runs the action again for the orders that failed. */
  onRetry: () => void;
  onDismiss: () => void;
}

/** "Đã xác nhận 8/10. 2 đơn lỗi." with the reason for each order, and a button that tries those again. */
export function BulkResult({ result: { done, total, failed }, onRetry, onDismiss }: BulkResultProps) {
  const some = failed.length > 0;
  return (
    <SdInform
      autoId="order-bulk-result"
      color={some ? 'warning' : 'success'}
      title={`${done} ${total - failed.length}/${total}.` + (some ? ` ${failed.length} đơn lỗi.` : '')}
      description={failed.map(({ code, message }) => `${code}: ${message}`).join(' ') || undefined}
      actionLabel={some ? 'Thử lại phần lỗi' : undefined}
      closable
      live
      onAction={onRetry}
      onClosed={onDismiss}
    />
  );
}
```

## Quy tắc

- MUST có một nút chính nổi bật; nút phụ dùng kiểu nhẹ hơn và thứ tự ổn định.
- MUST tối đa ba tác vụ cấp ngoài trong mỗi vùng; từ bốn tác vụ, giữ hai tác vụ ưu tiên và gom từ tác vụ thứ ba vào "Thao tác khác".
- MUST dùng "Cập nhật <entity>", không dùng "Chỉnh sửa" (E5); nút cập nhật có icon `edit`.
- MUST kiểm tra quyền cho từng tác vụ và cho menu: `SdPermission` quanh nút, `hasPermission(...) &&` trước từng `SdButtonItem`. Không có menu rỗng khi mọi tác vụ con bị ẩn.
- MUST hỏi xác nhận trước Xóa, Duyệt, Từ chối và mọi tác vụ đổi trạng thái, cả từng bản ghi lẫn hàng loạt; Từ chối và Hủy bắt buộc lý do (E13).
- MUST báo kết quả hàng loạt theo từng bản ghi: "Đã xác nhận 8/10. 2 đơn lỗi.", giữ dòng lỗi đang chọn, có "Thử lại phần lỗi".
- MUST chặn bấm lặp khi tác vụ đang chạy (`disabled`, `loading`).

## Lỗi hay gặp

- Coi request hàng loạt trả 200 là thành công toàn bộ: API trả kết quả từng bản ghi, phải đọc.
- Bỏ chọn tất cả sau tác vụ hàng loạt: người dùng mất dấu các dòng lỗi.
- Bọc `SdButtonItem` trong component khác: `SdButton` chỉ đọc các mục là con trực tiếp, mục bị bọc không hiện trong menu.
- Tác vụ Cập nhật, Chi tiết trên dòng danh sách: mở chi tiết bằng link trên mã; cập nhật nằm ở chi tiết.
