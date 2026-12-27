// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { useEffect, type ReactNode } from 'react';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { PatternRecord, RECORD_TIMEOUT, recordOf } from '../../../core/routing/pattern-record.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { canUpdateOrder, type OrderDto } from '../services/order.model.js';
import { OrderService } from '../services/order.service.js';

/** Reads the order of the address before its page opens. A failure (404, 403, no answer) takes the place of the page. */
export function OrderRecord({
  id,
  children,
}: {
  id: string;
  /** `onChange` takes the order that an action returned. */
  children: (order: OrderDto, onChange: (order: OrderDto) => void) => ReactNode;
}) {
  const orders = useApiService(OrderService);
  return (
    <PatternRecord
      recordKey={id}
      load={(signal) => recordOf(id, orders.detail(id, { signal, timeout: RECORD_TIMEOUT }))}
    >
      {(order, { set }) => children(order, set)}
    </PatternRecord>
  );
}

/**
 * An order that is confirmed or waits for approval cannot be updated. Its detail opens instead of a form that the API
 * would refuse later.
 */
export function UpdatableOrder({ order, children }: { order: OrderDto; children: ReactNode }) {
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const allowed = canUpdateOrder(order);
  const detail = href(['order', order.id, 'detail']);
  useEffect(() => {
    if (allowed) return;
    notify.info(`Đơn ${order.code} không còn sửa được.`);
    go(detail, { replace: true });
  }, [allowed, notify, order.code, go, detail]);
  return allowed && children;
}
