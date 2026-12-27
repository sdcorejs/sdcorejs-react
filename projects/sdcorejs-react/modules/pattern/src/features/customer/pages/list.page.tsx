// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Filter } from '@sdcorejs/utils/models';
import { SdButton } from '../../../../../../components/button/index.js';
import { SdTable, type SdTableOption, type SdTableRef } from '../../../../../../components/table/index.js';
import { SdPageList } from '../../../../../layout/index.js';
import { SdPermission, useSdPermission } from '../../../../../permission/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { ReloadAfterChanges } from '../../../services/record-changes.js';
import { CreateDrawer } from '../components/create-drawer.js';
import { DetailDrawer } from '../components/detail-drawer.js';
import { SummaryCards } from '../components/summary-cards.js';
import { UpdateDrawer } from '../components/update-drawer.js';
import {
  CUSTOMER_STATUS_OPTIONS,
  CUSTOMER_TYPE_OPTIONS,
  customerStatusBadge,
  type CustomerCounts,
  type CustomerDto,
  type CustomerSegment,
  type CustomerStatus,
} from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';

/** What the chosen score card asks for. */
const SEGMENT_FILTER: Readonly<Record<CustomerSegment, Filter<CustomerDto>>> = {
  individual: { field: 'type', operator: 'EQUAL', data: 'individual' },
  business: { field: 'type', operator: 'EQUAL', data: 'business' },
  vip: { field: 'tier', operator: 'EQUAL', data: 'vip' },
};

/** The drawer over the list. */
type CustomerDrawer =
  { readonly type: 'create' } | { readonly type: 'detail' | 'update'; readonly id: string };

/**
 * The list of customers. Detail, create and update open in a drawer and leave the address alone. `child` is the 360°
 * profile or the sheet, in the place of the list.
 */
export default function ListPage({ child }: { child: ReactNode }) {
  const customers = useApiService(CustomerService);
  const { hasPermission } = useSdPermission();
  const { href, go } = usePatternRouter();
  const table = useRef<SdTableRef<CustomerDto>>(null);
  const [segment, setSegment] = useState<CustomerSegment | null>(null);
  const [counts, setCounts] = useState<CustomerCounts | null>(null);
  const [drawer, setDrawer] = useState<CustomerDrawer | null>(null);
  const canOpenDetail = hasPermission('PATTERN_CUSTOMER_R_DETAIL');
  // The update takes the place of the detail, so the list keeps who opened the first of them.
  const opener = useRef<HTMLElement>(null);

  // The option stays the same for another group, so the table keeps its filters and its page size.
  const chosen = useRef(segment);
  useEffect(() => {
    if (chosen.current === segment) return;
    chosen.current = segment;
    table.current?.reloadFirstPage();
  }, [segment]);

  const option = useMemo<SdTableOption<CustomerDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items(_, req) {
        const filters = req.filters ?? [];
        // The numbers on the cards follow the filters of the table, without the chosen group.
        customers.counts(filters).then(setCounts, () => undefined);
        return customers.list({
          ...req,
          filters: chosen.current ? [...filters, SEGMENT_FILTER[chosen.current]] : filters,
        });
      },
      sort: { enable: true },
      filter: {
        search: {
          containFields: ['code', 'name', 'phone'],
          placeholder: 'Tìm theo mã, tên hoặc số điện thoại',
        },
      },
      columns: [
        {
          field: 'code',
          title: 'Mã khách hàng',
          type: 'string',
          width: '150px',
          sortable: true,
          cell: {
            templateRef: ({ item }) =>
              canOpenDetail ? (
                <button
                  type="button"
                  className="sd-pattern-link"
                  onClick={(event) => {
                    opener.current = event.currentTarget;
                    setDrawer({ type: 'detail', id: item.id });
                  }}
                >
                  {item.code}
                </button>
              ) : (
                item.code
              ),
          },
        },
        { field: 'name', title: 'Tên khách hàng', type: 'string', minWidth: '220px', sortable: true },
        {
          field: 'type',
          title: 'Loại',
          type: 'values',
          width: '140px',
          option: { items: CUSTOMER_TYPE_OPTIONS, valueField: 'id', displayField: 'name' },
          // The score cards filter by type. A field has one place to filter.
          filter: { disabled: true },
        },
        { field: 'phone', title: 'Điện thoại', type: 'string', width: '140px' },
        { field: 'email', title: 'Email', type: 'string', minWidth: '200px' },
        { field: 'debt', title: 'Công nợ (₫)', type: 'number', width: '150px', sortable: true },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          width: '170px',
          option: { items: CUSTOMER_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => customerStatusBadge(status as CustomerStatus),
        },
      ],
    }),
    [customers, canOpenDetail],
  );

  const close = () => setDrawer(null);
  return (
    <>
      <SdPageList
        title="Khách hàng"
        description="Khách cá nhân và doanh nghiệp đang giao dịch."
        child={child}
        headerRight={
          <SdPermission permission="PATTERN_CUSTOMER_C_CREATE">
            <SdButton
              title="Tạo khách hàng"
              prefixIcon="add"
              type="fill"
              color="primary"
              autoId="customer-create"
              onClick={() => setDrawer({ type: 'create' })}
            />
          </SdPermission>
        }
      >
        {/* The list reads again after a save, once the drawer is gone. */}
        <ReloadAfterChanges changes={customers.changes} table={table} waits={!!drawer} />
        <SummaryCards counts={counts} segment={segment} onSegmentChange={setSegment} />
        <SdTable ref={table} autoId="customer-list" option={option} />
      </SdPageList>
      {drawer?.type === 'create' && <CreateDrawer onClosed={close} />}
      {drawer?.type === 'detail' && (
        <DetailDrawer
          id={drawer.id}
          onUpdate={() => setDrawer({ type: 'update', id: drawer.id })}
          onProfile={() => {
            close();
            go(href(['customer', drawer.id, '360']));
          }}
          onClosed={close}
        />
      )}
      {drawer?.type === 'update' && (
        <UpdateDrawer
          id={drawer.id}
          onClosed={() => {
            close();
            opener.current?.focus();
          }}
        />
      )}
    </>
  );
}
