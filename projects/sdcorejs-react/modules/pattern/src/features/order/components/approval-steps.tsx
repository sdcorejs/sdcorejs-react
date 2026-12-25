// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { useMemo } from 'react';
import type { Color } from '@sdcorejs/utils/models';
import type { SdBadgeData } from '../../../../../../components/badge/index.js';
import { SdSection } from '../../../../../../components/section/index.js';
import { SdTimeline, type SdTimelineItem } from '../../../../../../components/timeline/index.js';
import type { OrderApprovalStepDto, OrderDto } from '../services/order.model.js';

interface Step {
  action: string;
  icon: string;
  color: Color;
  badge?: SdBadgeData;
}
const STEP: Readonly<Record<OrderApprovalStepDto['action'], Step>> = {
  submit: { action: 'gửi duyệt', icon: 'send', color: 'primary' },
  approve: {
    action: 'duyệt',
    icon: 'check',
    color: 'success',
    badge: { title: 'Đã duyệt', color: 'success' },
  },
  reject: {
    action: 'từ chối',
    icon: 'close',
    color: 'error',
    badge: { title: 'Từ chối', color: 'error' },
  },
};

const eventsOf = ({ approvalHistory, createdAt, creator }: OrderDto): SdTimelineItem[] => [
  {
    id: 'created',
    at: createdAt,
    icon: 'add',
    content: { layout: 'event', data: { title: creator + ' tạo đơn' } },
  },
  ...approvalHistory.map((step, index): SdTimelineItem => {
    const { action, icon, color, badge } = STEP[step.action];
    return {
      id: 'step-' + index,
      at: step.at,
      icon,
      color,
      content: { layout: 'event', data: { title: `${step.by} ${action}`, badge, note: step.reason } },
    };
  }),
];

/** What happened to an order until now, oldest first: who made it, who sent it for approval and who decided. */
export function ApprovalSteps({ order }: { order: OrderDto }) {
  const items = useMemo(() => eventsOf(order), [order]);
  return (
    <SdSection title="Quy trình duyệt">
      <div className="sd-pattern-fields">
        <SdTimeline
          groupBy="none"
          size="sm"
          autoId="order-approval"
          ariaLabel="Quy trình duyệt"
          items={items}
        />
        {!order.approvalHistory.length && <small>Chưa gửi duyệt</small>}
      </div>
    </SdSection>
  );
}
