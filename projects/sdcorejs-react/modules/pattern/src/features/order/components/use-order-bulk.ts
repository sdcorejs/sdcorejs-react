// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { useCallback, useState, type RefObject } from 'react';
import type { SdTableRef } from '../../../../../../components/table/index.js';
import { useSdConfirm } from '../../../../../../services/confirm/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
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
            done: action === 'confirm' ? 'Đã xác nhận' : 'Đã huỷ',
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
          `Huỷ ${items.length} đơn hàng đã chọn. Lý do được ghi vào từng đơn.`,
          {
            title: 'Huỷ đơn hàng',
            label: 'Lý do huỷ',
            required: true,
            maxlength: 200,
            yesTitle: 'Huỷ đơn',
            noTitle: 'Không huỷ',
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
