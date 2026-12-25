// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import { useEffect, useState } from 'react';
import type { PagingRes } from '@sdcorejs/utils/models';
import { SdBadge, type SdBadgeData } from '../../../../../../components/badge/index.js';
import { SdSectionItem } from '../../../../../../components/section/index.js';
import { SdHref } from '../../../../../../directives/index.js';
import { useSdFormat } from '../../../../../../pipes/index.js';
import { SdIcon } from '../../../../../icon/index.js';
import { useSdPermission } from '../../../../../permission/index.js';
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
