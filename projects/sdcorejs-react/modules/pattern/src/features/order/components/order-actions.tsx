// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { useState } from 'react';
import { SdButton } from '../../../../../../components/button/index.js';
import { useSdConfirm } from '../../../../../../services/confirm/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { SdPermission } from '../../../../../permission/index.js';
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
