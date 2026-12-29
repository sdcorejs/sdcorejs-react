// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { useState } from 'react';
import { SdBadge } from '../../../../../../components/badge/index.js';
import { SdButton } from '../../../../../../components/button/index.js';
import { SdDataState } from '../../../../../../components/data-state/index.js';
import { SdSection, SdSectionItem } from '../../../../../../components/section/index.js';
import { SdSideDrawer } from '../../../../../../components/side-drawer/index.js';
import { SdView } from '../../../../../../components/view/index.js';
import { sdEmpty, useSdFormat } from '../../../../../../pipes/index.js';
import { SdPageDetail, useSdPageList } from '../../../../../layout/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RECORD_TIMEOUT, recordOf } from '../../../core/routing/pattern-record.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { recordFailure } from '../../../utils/api-error.js';
import { useResource } from '../../../utils/use-resource.js';
import { CustomerService } from '../../customer/services/customer.service.js';
import { ApprovalSteps } from '../components/approval-steps.js';
import { LinesView } from '../components/lines-view.js';
import { OrderActions, type OrderActionsProps } from '../components/order-actions.js';
import { OrderRecord } from '../components/order-record.js';
import { orderApprovalBadge, orderStatusBadge, type OrderDto } from '../services/order.model.js';
import { OrderService } from '../services/order.service.js';

/** The detail of an order: a drawer over the list, or a page in its place, as `detail` of `SdPageList` says. */
export default function DetailPage({ id }: { id: string }) {
  if (useSdPageList()?.detail === 'drawer') return <OrderDrawer id={id} />;
  return (
    <OrderRecord id={id}>
      {(order, onChange) => <OrderPage key={id} order={order} onChange={onChange} />}
    </OrderRecord>
  );
}

const badgesOf = (order: OrderDto) => [orderStatusBadge(order.status), orderApprovalBadge(order.approval)];

/**
 * A short look at an order, with what someone who approves it has to know: its lines and why it came back. The drawer
 * opens at once and loads the order inside. Closing it leads to the list.
 */
function OrderDrawer({ id }: { id: string }) {
  const orders = useApiService(OrderService);
  const { href, go } = usePatternRouter();
  const { datetime, number } = useSdFormat();
  const [open, setOpen] = useState(true);
  const {
    state,
    value: order,
    error,
    reload,
    set,
  } = useResource(id, (signal) => recordOf(id, orders.detail(id, { signal, timeout: RECORD_TIMEOUT })));
  const failure = recordFailure(error);
  return (
    <SdSideDrawer
      open={open}
      onOpenChange={setOpen}
      width="600px"
      autoId="order-detail"
      title="Đơn hàng"
      headerLeft={
        order && (
          <span className="sd-pattern-actions">
            <span>{'Đơn hàng ' + order.code}</span>
            <SdBadge {...orderStatusBadge(order.status)} />
          </span>
        )
      }
      headerRight={
        <SdButton
          prefixIcon="open_in_full"
          tooltip="Mở trang chi tiết"
          type="text"
          autoId="order-open-page"
          onClick={() => go(href(['order', id, 'detail'], { view: 'page' }))}
        />
      }
      onClosed={() => go(href(['order']))}
      footer={order && <OrderActions order={order} onChange={set} />}
    >
      <SdDataState
        state={state === 'ready' ? 'success' : state === 'error' ? failure : 'loading'}
        retryable={failure === 'error'}
        onRetry={reload}
      >
        {order && (
          <div className="sd-pattern-stack">
            <SdSection title="Thông tin chung">
              <SdSectionItem label="Khách hàng">{order.customer}</SdSectionItem>
              <SdSectionItem label="Kênh bán">{order.channel}</SdSectionItem>
              <SdSectionItem label="Kho xuất">{order.warehouse}</SdSectionItem>
              <SdSectionItem label="Thanh toán">{order.payment}</SdSectionItem>
              <SdSectionItem label="Ngày tạo">{datetime(order.createdAt)}</SdSectionItem>
              <SdSectionItem label="Tổng tiền (₫)">{number(order.total, 0)}</SdSectionItem>
              <SdSectionItem label="Trạng thái">
                <span className="sd-pattern-actions">
                  {badgesOf(order).map((badge) => (
                    <SdBadge key={badge.type} {...badge} />
                  ))}
                </span>
              </SdSectionItem>
              {order.approval === 'rejected' && (
                <SdSectionItem label="Lý do từ chối">
                  {sdEmpty(order.approvalHistory.at(-1)?.reason)}
                </SdSectionItem>
              )}
            </SdSection>
            <LinesView lines={order.lines} />
          </div>
        )}
      </SdDataState>
    </SdSideDrawer>
  );
}

/** Everything about an order, with the steps of its approval at the side. */
function OrderPage({ order, onChange }: OrderActionsProps) {
  const customers = useApiService(CustomerService);
  const { href } = usePatternRouter();
  const { date, datetime } = useSdFormat();
  // The order keeps the name of the customer from that day. The phone number is the one of today.
  const customer = useResource(order.customerId || null, () => customers.cachedDetail(order.customerId));
  const { approval, approvalHistory } = order;
  const submitted = approvalHistory.filter(({ action }) => action === 'submit').at(-1);
  const decided = approval === 'approved' || approval === 'rejected' ? approvalHistory.at(-1) : undefined;
  const facts = [
    ['Khách hàng', order.customer],
    ['Điện thoại', customer.value?.phone],
    ['Kênh bán', order.channel],
    ['Kho xuất', order.warehouse],
    ['Thanh toán', order.payment],
    ['Ngày tạo', datetime(order.createdAt)],
    ['Ngày giao', date(order.deliveredAt)],
    ['Mã vận đơn', order.tracking],
  ];
  return (
    <SdPageDetail
      title={'Chi tiết đơn hàng #' + order.code}
      description={order.customer + ' · ' + order.channel}
      badges={badgesOf(order)}
      backLink={href(['order'])}
      headerRight={
        <div className="sd-pattern-actions">
          <OrderActions order={order} onChange={onChange} />
        </div>
      }
      aside={<ApprovalSteps order={order} />}
    >
      <div className="sd-pattern-stack">
        <SdSection title="Thông tin chung">
          <div className="sd-pattern-grid">
            {facts.map(([label, display]) => (
              <SdView key={label} label={label} display={display} />
            ))}
          </div>
        </SdSection>
        <LinesView lines={order.lines} />
        <SdSection title="Thông tin phê duyệt">
          <SdSectionItem label="Trạng thái duyệt">
            <SdBadge {...orderApprovalBadge(approval)} />
          </SdSectionItem>
          <SdSectionItem label="Người gửi duyệt">{sdEmpty(submitted?.by)}</SdSectionItem>
          <SdSectionItem label="Người duyệt">{sdEmpty(decided?.by)}</SdSectionItem>
          <SdSectionItem label="Lý do từ chối">{sdEmpty(decided?.reason)}</SdSectionItem>
          <SdSectionItem label="Ghi chú">{sdEmpty(order.note)}</SdSectionItem>
        </SdSection>
      </div>
    </SdPageDetail>
  );
}
