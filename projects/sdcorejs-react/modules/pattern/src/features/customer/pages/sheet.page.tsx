// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { SdButton } from '../../../../../../components/button/index.js';
import { SdDataState } from '../../../../../../components/data-state/index.js';
import { SdInform } from '../../../../../../components/inform/index.js';
import { SdSection, SdSectionItem } from '../../../../../../components/section/index.js';
import { sdEmpty, useSdFormat } from '../../../../../../pipes/index.js';
import { SdPageDetail } from '../../../../../layout/index.js';
import { SdPermission, useSdPermission } from '../../../../../permission/index.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import type { Resource } from '../../../utils/use-resource.js';
import { CustomerRelation, type CustomerRelationKind } from '../components/customer-relation.js';
import { UpdateDrawer } from '../components/update-drawer.js';
import { customerStatusBadge, customerTypeName } from '../services/customer.model.js';
import type { CustomerPageProps } from './profile.page.js';

const RELATIONS = [
  { kind: 'orders', id: 'don-hang', title: 'Đơn hàng' },
  { kind: 'debts', id: 'cong-no', title: 'Công nợ' },
  { kind: 'documents', id: 'tai-lieu', title: 'Tài liệu' },
  { kind: 'activity', id: 'hoat-dong', title: 'Hoạt động' },
] as const;

type States = Partial<Record<CustomerRelationKind, Resource<unknown>['state']>>;

/** Draws `children` once the place comes near the screen, or at once for printing. */
function WhenNear({ now, waiting, children }: { now: boolean; waiting: ReactNode; children: ReactNode }) {
  const [place, setPlace] = useState<HTMLElement | null>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  if (now && !near) setNear(true);
  useEffect(() => {
    if (!place || near) return;
    const observer = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && setNear(true),
      { rootMargin: '200px' },
    );
    observer.observe(place);
    return () => observer.disconnect();
  }, [place, near]);
  return <div ref={setPlace}>{near ? children : waiting}</div>;
}

/** Everything about a customer below each other, to read and to print. Parts further down load when they come near. */
export default function SheetPage({ customer, onSaved }: CustomerPageProps) {
  const { hasPermission } = useSdPermission();
  const { href } = usePatternRouter();
  const { date } = useSdFormat();
  const [updating, setUpdating] = useState(false);
  const [versions, setVersions] = useState<Partial<Record<CustomerRelationKind, number>>>({});
  const [states, setStates] = useState<States>({});
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState(false);
  const relations = RELATIONS.filter(
    ({ kind }) => kind !== 'debts' || hasPermission('PATTERN_CUSTOMER_R_DEBTS'),
  );
  const answers = relations.map(({ kind }) => states[kind]);
  const settled = answers.every((state) => state === 'ready' || state === 'error');
  const failed = answers.includes('error');

  const report = useCallback(
    (kind: CustomerRelationKind, state: Resource<unknown>['state']) =>
      setStates((old) => ({ ...old, [kind]: state })),
    [],
  );
  const reread = (kinds: readonly CustomerRelationKind[]) => {
    setVersions((old) => ({
      ...old,
      ...Object.fromEntries(kinds.map((kind) => [kind, (old[kind] ?? 0) + 1])),
    }));
    setStates((old) => ({ ...old, ...Object.fromEntries(kinds.map((kind) => [kind, 'loading'])) }));
  };

  useEffect(() => {
    if (!printing || !settled) return;
    // The last answers are on the page now. The dialog of the browser stops everything else.
    const timer = setTimeout(() => {
      setPrinting(false);
      setPrintError(failed);
      if (!failed) window.print();
    });
    return () => clearTimeout(timer);
  }, [printing, settled, failed]);

  function print() {
    setPrintError(false);
    reread(relations.map(({ kind }) => kind).filter((kind) => states[kind] === 'error'));
    setPrinting(true);
  }

  return (
    <>
      <SdPageDetail
        toc
        className="sd-pattern-sheet"
        title={`Hồ sơ khách hàng #${customer.code}`}
        description={`${customer.name} · ${customerTypeName(customer.type)}`}
        badges={[customerStatusBadge(customer.status)]}
        backLink={href(['customer'])}
        headerRight={
          <div className="sd-pattern-actions">
            <SdButton
              title="In hồ sơ"
              type="light"
              color="primary"
              prefixIcon="print"
              autoId="customer-sheet-print"
              loading={printing}
              onClick={print}
            />
            <SdPermission permission="PATTERN_CUSTOMER_U_UPDATE">
              <SdButton
                title="Cập nhật khách hàng"
                type="fill"
                color="primary"
                prefixIcon="edit"
                autoId="customer-sheet-update"
                onClick={() => setUpdating(true)}
              />
            </SdPermission>
          </div>
        }
      >
        {printError && (
          <SdInform
            error
            live
            description="Chưa thể in vì một phần hồ sơ chưa tải được. Bấm In hồ sơ để thử lại."
          />
        )}
        <div className="sd-pattern-stack">
          <SdSection id="thong-tin" title="Thông tin chung" dividers="header">
            <SdSectionItem label="Mã khách hàng">{customer.code}</SdSectionItem>
            <SdSectionItem label="Tên khách hàng">{customer.name}</SdSectionItem>
            <SdSectionItem label="Loại khách hàng">
              {customerTypeName(customer.type) + (customer.tier === 'vip' ? ' · VIP' : '')}
            </SdSectionItem>
            {customer.type === 'business' && (
              <SdSectionItem label="Mã số thuế">{sdEmpty(customer.taxCode)}</SdSectionItem>
            )}
            <SdSectionItem label="Ngày tạo">{date(customer.createdAt)}</SdSectionItem>
            <SdSectionItem label="Ghi chú">{sdEmpty(customer.note)}</SdSectionItem>
          </SdSection>
          <SdSection id="lien-he" title="Liên hệ" dividers="header">
            <SdSectionItem label="Email">{customer.email}</SdSectionItem>
            <SdSectionItem label="Điện thoại">{customer.phone}</SdSectionItem>
            <SdSectionItem label="Địa chỉ">{sdEmpty(customer.address)}</SdSectionItem>
          </SdSection>
          {relations.map(({ kind, id, title }) => (
            <WhenNear
              key={kind}
              now={printing}
              waiting={
                <SdSection id={id} title={title} dividers="header">
                  <SdDataState compact state="loading" />
                </SdSection>
              }
            >
              <CustomerRelation
                customerId={customer.id}
                kind={kind}
                title={title}
                limit={null}
                sectionId={id}
                autoId={'customer-sheet-section-' + id}
                more={href(['customer', customer.id, '360'], { tab: kind })}
                version={versions[kind]}
                onStateChange={report}
              />
            </WhenNear>
          ))}
        </div>
      </SdPageDetail>
      {updating && (
        <UpdateDrawer
          id={customer.id}
          onSaved={(saved) => {
            onSaved(saved);
            reread(['activity']);
          }}
          onClosed={() => setUpdating(false)}
        />
      )}
    </>
  );
}
