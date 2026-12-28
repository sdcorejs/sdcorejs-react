// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import { useState, type ReactNode } from 'react';
import { SdButton } from '../../../../../../components/button/index.js';
import { SdTab, SdTabGroup } from '../../../../../../components/tab/index.js';
import { SdPageDetail } from '../../../../../layout/index.js';
import { SdPermission, useSdPermission } from '../../../../../permission/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { queryOf, withQuery } from '../../../core/routing/pattern-address.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useResource } from '../../../utils/use-resource.js';
import { ActivityView } from '../components/activity-view.js';
import { DebtsView } from '../components/debts-view.js';
import { DocumentsView } from '../components/documents-view.js';
import { OrdersView } from '../components/orders-view.js';
import { Overview, OverviewAside } from '../components/overview.js';
import { UpdateDrawer } from '../components/update-drawer.js';
import { customerStatusBadge, customerTypeName, type CustomerDto } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';

const TABS = [
  { key: 'overview', label: 'Tổng quan' },
  { key: 'orders', label: 'Đơn hàng' },
  { key: 'debts', label: 'Công nợ' },
  { key: 'documents', label: 'Tài liệu' },
  { key: 'activity', label: 'Hoạt động' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

export interface CustomerPageProps {
  customer: CustomerDto;
  onSaved: (customer: CustomerDto) => void;
}

/**
 * The 360° profile. The address keeps the tab, so a link opens it. A tab loads when it is first opened and keeps its page
 * and filters after that.
 */
export default function ProfilePage({ customer, onSaved }: CustomerPageProps) {
  const customers = useApiService(CustomerService);
  const { hasPermission } = useSdPermission();
  const { url, href, go } = usePatternRouter();
  const [updating, setUpdating] = useState(false);
  const [version, setVersion] = useState(0);
  const { id } = customer;
  const summary = useResource(id, (signal) => customers.summary(id, { signal }));
  const totals = summary.state === 'ready' ? summary.value : undefined;

  const tabs = TABS.filter(({ key }) => key !== 'debts' || hasPermission('PATTERN_CUSTOMER_R_DEBTS'));
  const wanted = queryOf(url).get('tab');
  const active = tabs.find(({ key }) => key === wanted)?.key ?? 'overview';
  const [opened, setOpened] = useState<readonly TabKey[]>([active]);
  if (!opened.includes(active)) setOpened([...opened, active]);

  const overdue = totals?.overdueCount ?? 0;
  const badges: Partial<Record<TabKey, number>> = {
    orders: totals?.orderCount,
    documents: totals?.documentCount,
    debts: overdue || undefined,
  };
  const views: Record<TabKey, () => ReactNode> = {
    overview: () => <Overview customerId={id} version={version} summary={summary} />,
    orders: () => <OrdersView customerId={id} />,
    debts: () => <DebtsView customerId={id} />,
    documents: () => <DocumentsView customerId={id} />,
    activity: () => <ActivityView customerId={id} version={version} />,
  };
  return (
    <>
      <SdPageDetail
        width="wide"
        title={`Hồ sơ khách hàng #${customer.code}`}
        description={`${customer.name} · ${customerTypeName(customer.type)}`}
        badges={[customerStatusBadge(customer.status)]}
        backLink={href(['customer'])}
        headerRight={
          <SdPermission permission="PATTERN_CUSTOMER_U_UPDATE">
            <SdButton
              title="Cập nhật khách hàng"
              prefixIcon="edit"
              type="fill"
              color="primary"
              autoId="customer-profile-update"
              onClick={() => setUpdating(true)}
            />
          </SdPermission>
        }
        subheader={
          <SdTabGroup
            selectedIndex={tabs.findIndex(({ key }) => key === active)}
            onSelectedIndexChange={(index) => {
              const key = tabs[index]?.key;
              if (key && key !== active)
                go(withQuery(url, { tab: key === 'overview' ? null : key }), { replace: true });
            }}
          >
            {tabs.map(({ key, label }) => (
              <SdTab
                key={key}
                label={label}
                badge={badges[key]}
                badgeColor={key === 'debts' ? 'error' : null}
                ariaLabel={key === 'debts' && overdue ? `Công nợ, ${overdue} hóa đơn quá hạn` : undefined}
              />
            ))}
          </SdTabGroup>
        }
        aside={active === 'overview' && <OverviewAside customer={customer} />}
      >
        {tabs
          .filter(({ key }) => opened.includes(key))
          .map(({ key }) => (
            <div key={key} hidden={key !== active} data-customer-tab={key}>
              {views[key]()}
            </div>
          ))}
      </SdPageDetail>
      {updating && (
        <UpdateDrawer
          id={id}
          onSaved={(saved) => {
            onSaved(saved);
            summary.reload();
            setVersion((old) => old + 1);
          }}
          onClosed={() => setUpdating(false)}
        />
      )}
    </>
  );
}
