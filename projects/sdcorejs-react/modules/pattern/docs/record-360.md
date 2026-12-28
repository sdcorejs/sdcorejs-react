# Hồ sơ Record 360

Mở **Khách hàng** trong catalog và chọn một trong hai cách xem. Cả hai dùng chung bản ghi do `CustomerRecord` tải và drawer cập nhật. Mẫu dùng API giả lập của pattern. Khách hàng số 12 có dữ liệu để thử các liên kết, khách hàng số 39 minh họa hồ sơ trống.

## Tổng quan và tab chi tiết

Mở `customer/12/360` để xem chỉ số, quan hệ gần đây, thông tin chung và ghi chú. Chọn chỉ số Công nợ để mở bảng hóa đơn đã lọc Quá hạn. Sao chép URL của bảng để mở lại bộ lọc đó. Chọn Xem tất cả trong thẻ để vào tab tương ứng.

Số trên tab Đơn hàng và Tài liệu là tổng số bản ghi. Số đỏ trên tab Công nợ là số hóa đơn quá hạn. Mỗi thẻ Tổng quan chỉ tải tối đa năm dòng. Khi một thẻ lỗi, nút Thử lại tải riêng phần đó. Tab chi tiết tải ở lần mở đầu tiên. Vai trò Chỉ xem trong mẫu không có quyền xem công nợ.

Thẻ quan hệ dùng chung cho hai cách xem:

<!-- @source features/customer/components/customer-relation.tsx -->
```tsx
import { useEffect, useState } from 'react';
import type { PagingRes } from '@sdcorejs/utils/models';
import { SdBadge, type SdBadgeData } from '@sdcorejs/react/components/badge';
import { SdSectionItem } from '@sdcorejs/react/components/section';
import { SdHref } from '@sdcorejs/react/directives';
import { useSdFormat } from '@sdcorejs/react/pipes';
import { SdIcon } from '@sdcorejs/react/modules/icon';
import { useSdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RelationCard } from '../../../core/relation-card/relation-card.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useResource, type Resource } from '../../../utils/use-resource.js';
import { orderStatusBadge } from '../../order/services/order.model.js';
import {
  debtStatusBadge,
  type CustomerDocumentDto,
  type CustomerRelationProps,
} from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { DocumentPreview } from './document-preview.js';

const RELATIONS = {
  orders: { title: 'Đơn hàng gần đây', empty: 'Khách hàng chưa có đơn hàng.' },
  debts: { title: 'Công nợ', empty: 'Khách hàng không có công nợ.' },
  documents: { title: 'Tài liệu', empty: 'Khách hàng chưa có tài liệu.' },
  activity: { title: 'Hoạt động', empty: 'Khách hàng chưa có hoạt động.' },
} as const;

export type CustomerRelationKind = keyof typeof RELATIONS;

interface RelationRow {
  id: string;
  title: string;
  date: string;
  datePrefix?: string;
  amount?: number;
  orderId?: string;
  badge?: SdBadgeData;
  document?: CustomerDocumentDto;
  category?: string;
  icon?: { name: string; color?: 'error' | 'success' | 'info' };
}

const fileSize = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const MEGABYTE = 1024 * 1024;

function fileIcon(extension: string): RelationRow['icon'] {
  if (extension === 'PDF') return { name: 'picture_as_pdf', color: 'error' };
  if (['XLS', 'XLSX', 'CSV'].includes(extension)) return { name: 'table_chart', color: 'success' };
  return { name: 'description', color: 'info' };
}
function documentRow(document: CustomerDocumentDto): RelationRow {
  const extension = document.name.split('.').pop()?.toUpperCase() ?? '';
  const size =
    document.size >= MEGABYTE
      ? fileSize.format(document.size / MEGABYTE) + ' MB'
      : fileSize.format(document.size / 1024) + ' KB';
  return {
    id: document.id,
    title: document.name,
    date: document.uploadedAt,
    document,
    category: [extension, size].filter(Boolean).join(' · '),
    icon: fileIcon(extension),
  };
}

const rows = async <T,>(
  page: Promise<PagingRes<T>>,
  row: (item: T) => RelationRow,
): Promise<PagingRes<RelationRow>> => {
  const { items, total } = await page;
  return { items: items.map(row), total };
};

function readRelation(
  customers: CustomerService,
  kind: CustomerRelationKind,
  id: string,
  limit: number | undefined,
  signal: AbortSignal,
): Promise<PagingRes<RelationRow>> {
  switch (kind) {
    case 'orders':
      return rows(customers.orders(id, limit, { signal }), (order) => ({
        id: order.id,
        title: order.code,
        date: order.createdAt,
        orderId: order.id,
        amount: order.total,
        badge: orderStatusBadge(order.status),
      }));
    case 'debts':
      return rows(customers.debts(id, limit, { signal }), (debt) => ({
        id: debt.id,
        title: debt.orderCode,
        date: debt.dueDate,
        datePrefix: 'Hạn ',
        orderId: debt.orderId,
        amount: debt.amount,
        badge: debtStatusBadge(debt),
      }));
    case 'documents':
      return rows(customers.documents(id, limit, { signal }), documentRow);
    case 'activity':
      return rows(customers.activities(id, limit, { signal }), (event) => ({
        id: event.id,
        title: event.title,
        date: event.date,
        category: event.category,
        icon: { name: 'history' },
      }));
  }
}

export interface CustomerRelationCardProps extends CustomerRelationProps {
  kind: CustomerRelationKind;
  /** How many records to show. Null shows them all. */
  limit?: number | null;
  title?: string;
  autoId?: string;
  sectionId?: string;
  /** Address of all records of this kind. */
  more?: string;
  /** Debts past their date. The badge counts these. */
  overdueCount?: number;
  onStateChange?: (kind: CustomerRelationKind, state: Resource<unknown>['state']) => void;
}

/** The newest orders, debts, documents or events of a customer. Each card loads and fails for itself. */
export function CustomerRelation({
  customerId,
  version = 0,
  kind,
  limit = 5,
  title = RELATIONS[kind].title,
  autoId = 'customer-360-card-' + kind,
  sectionId,
  more,
  overdueCount = 0,
  onStateChange,
}: CustomerRelationCardProps) {
  const customers = useApiService(CustomerService);
  const { hasPermission } = useSdPermission();
  const { href } = usePatternRouter();
  const { date, number } = useSdFormat();
  const [shown, setShown] = useState<CustomerDocumentDto | null>(null);
  const { state, value, reload } = useResource([customerId, kind, limit, version].join(':'), (signal) =>
    readRelation(customers, kind, customerId, limit ?? undefined, signal),
  );
  useEffect(() => onStateChange?.(kind, state), [onStateChange, kind, state]);
  const canOpenOrder = hasPermission('PATTERN_ORDER_R_DETAIL');
  const page = state === 'ready' ? value : undefined;
  return (
    <>
      <RelationCard
        title={title}
        sectionId={sectionId}
        autoId={autoId}
        total={page?.total}
        totalLabel={overdueCount ? overdueCount + ' quá hạn' : null}
        totalColor={overdueCount ? 'error' : 'primary'}
        empty={!page?.items.length}
        emptyText={RELATIONS[kind].empty}
        state={state}
        more={more}
        onRetry={reload}
      >
        {page?.items.map((row) => (
          <SdSectionItem
            key={row.id}
            labelWidth="auto"
            itemLeft={
              <div className="sd-pattern-identity">
                {row.icon && (
                  <span className="sd-pattern-identity__icon" data-color={row.icon.color} aria-hidden="true">
                    <SdIcon name={row.icon.name} size="18px" />
                  </span>
                )}
                <div className="sd-pattern-two-lines">
                  {row.orderId && canOpenOrder ? (
                    <SdHref className="sd-pattern-link" url={href(['order', row.orderId, 'detail'])}>
                      {row.title}
                    </SdHref>
                  ) : row.document ? (
                    <button
                      type="button"
                      className="sd-pattern-link"
                      data-quiet=""
                      onClick={() => setShown(row.document!)}
                    >
                      {row.title}
                    </button>
                  ) : (
                    <span>{row.title}</span>
                  )}
                  <small>{row.category ?? (row.datePrefix ?? '') + date(row.date)}</small>
                </div>
              </div>
            }
          >
            <span className="sd-pattern-actions">
              {row.badge && <SdBadge type="round" color={row.badge.color} title={row.badge.title} />}
              {row.amount !== undefined ? (
                <span className="sd-pattern-number">{number(row.amount, 0)}</span>
              ) : (
                !row.document && <small className="sd-pattern-number">{date(row.date, 'dd/MM')}</small>
              )}
            </span>
          </SdSectionItem>
        ))}
      </RelationCard>
      {shown && <DocumentPreview document={shown} onClosed={() => setShown(null)} />}
    </>
  );
}
```

## Hồ sơ một trang

Mở `customer/12/sheet` từ catalog. Chọn một mục trong mục lục để chia sẻ đường dẫn, ví dụ `customer/12/sheet#tai-lieu`. Mục lục hiện từ 1200px. Các phần quan hệ tải khi cuộn đến. Nút In hồ sơ chờ tất cả phần được phép xem tải xong rồi mở hộp thoại in. Nếu một phần lỗi, người dùng có thể thử in lại. Header hồ sơ 360 hiện có một nút cập nhật, bản một trang có lối vào riêng trong catalog.

## Mã nguồn của trang một trang

<!-- @source features/customer/pages/sheet.page.tsx -->
```tsx
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdInform } from '@sdcorejs/react/components/inform';
import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';
import { sdEmpty, useSdFormat } from '@sdcorejs/react/pipes';
import { SdPageDetail } from '@sdcorejs/react/modules/layout';
import { SdPermission, useSdPermission } from '@sdcorejs/react/modules/permission';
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
```
