// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import { SdCard, type SdCardStatData } from '../../../../../../components/card/index.js';
import { SdSection, SdSectionItem } from '../../../../../../components/section/index.js';
import { sdTableQueryParams } from '../../../../../../components/table/index.js';
import { sdEmpty, useSdFormat } from '../../../../../../pipes/index.js';
import { useSdPermission } from '../../../../../permission/index.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import type { Resource } from '../../../utils/use-resource.js';
import { orderStatusBadge } from '../../order/services/order.model.js';
import type { CustomerDto, CustomerRelationProps, CustomerSummaryDto } from '../services/customer.model.js';
import { CustomerRelation } from './customer-relation.js';

const money = new Intl.NumberFormat('vi-VN', {
  notation: 'compact',
  compactDisplay: 'long',
  maximumFractionDigits: 2,
});

interface Stat {
  key: string;
  data: Pick<SdCardStatData, 'label' | 'context' | 'contextColor'> & { value: string | null | undefined };
  link?: string;
}

export interface OverviewProps extends CustomerRelationProps {
  summary: Resource<CustomerSummaryDto>;
}

/** Numbers and the newest records of a customer. Numbers and cards link to their tab. */
export function Overview({ customerId, version, summary }: OverviewProps) {
  const { hasPermission } = useSdPermission();
  const { href } = usePatternRouter();
  const { date } = useSdFormat();
  const canReadDebts = hasPermission('PATTERN_CUSTOMER_R_DEBTS');
  const tab = (name: string, query?: Record<string, string>) =>
    href(['customer', customerId, '360'], { tab: name, ...query });
  const value = summary.state === 'ready' ? summary.value : undefined;
  const last = value?.lastOrder;
  const stats: Stat[] = [
    {
      key: 'revenue',
      data: {
        label: 'Doanh số 12 tháng',
        value: value && money.format(value.revenue12m),
        context: value && value.orderCount + ' đơn',
      },
      link: tab('orders'),
    },
    {
      key: 'last-order',
      data: {
        label: 'Đơn gần nhất',
        value: last && date(last.date),
        context: last ? last.code + ' · ' + orderStatusBadge(last.status).title : undefined,
      },
      link: last && hasPermission('PATTERN_ORDER_R_DETAIL') ? href(['order', last.id, 'detail']) : undefined,
    },
    {
      key: 'owner',
      data: { label: 'Phụ trách', value: value?.owner.name, context: value?.owner.team },
    },
  ];
  if (canReadDebts)
    stats.unshift({
      key: 'debt',
      data: {
        label: 'Công nợ',
        value: value && money.format(value.debtTotal),
        context: value && money.format(value.overdueTotal) + ' quá hạn',
        contextColor: value?.overdueCount ? 'error' : 'secondary',
      },
      link: tab('debts', sdTableQueryParams('customer-debts', { columnFilter: { status: 'OVERDUE' } })),
    });
  return (
    <div className="sd-pattern-overview">
      <div className="sd-pattern-cards">
        {stats.map(({ key, data, link }) => (
          <SdCard
            key={key}
            autoId={'customer-360-stat-' + key}
            content={{ layout: 'stat', data: { ...data, value: data.value ?? null, format: 'text' } }}
            behavior={link ? 'link' : 'static'}
            link={link}
            loading={summary.state === 'loading'}
            error={summary.state === 'error'}
            onRetry={summary.reload}
          />
        ))}
      </div>
      <div className="sd-pattern-overview__relations">
        <CustomerRelation customerId={customerId} kind="orders" more={tab('orders')} />
        {canReadDebts && (
          <CustomerRelation
            customerId={customerId}
            kind="debts"
            overdueCount={value?.overdueCount}
            more={tab('debts')}
          />
        )}
        <CustomerRelation customerId={customerId} kind="documents" more={tab('documents')} />
        <CustomerRelation customerId={customerId} kind="activity" version={version} more={tab('activity')} />
      </div>
    </div>
  );
}

/** What stays the same about a customer, next to the overview. */
export function OverviewAside({ customer }: { customer: CustomerDto }) {
  const { date } = useSdFormat();
  const facts = [
    ...(customer.type === 'business' ? [['Mã số thuế', sdEmpty(customer.taxCode)]] : []),
    ['Hạng', customer.tier === 'vip' ? 'VIP' : 'Tiêu chuẩn'],
    ['Điện thoại', sdEmpty(customer.phone)],
    ['Email', sdEmpty(customer.email)],
    ['Địa chỉ', sdEmpty(customer.address)],
    ['Ngày tạo', date(customer.createdAt)],
  ];
  return (
    <div className="sd-pattern-stack sd-pattern-aside">
      <SdSection title="Thông tin chung">
        {facts.map(([label, value]) => (
          <SdSectionItem key={label} label={label!} labelWidth="96px">
            {value}
          </SdSectionItem>
        ))}
      </SdSection>
      <SdSection title="Ghi chú">
        <div className="sd-pattern-fields">{sdEmpty(customer.note)}</div>
      </SdSection>
    </div>
  );
}
