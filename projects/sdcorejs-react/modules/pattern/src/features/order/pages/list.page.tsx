// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PagingReq } from '@sdcorejs/utils/models';
import { SdButton } from '../../../../../../components/button/index.js';
import {
  SdTable,
  type SdTableColumn,
  type SdTableOption,
  type SdTableRef,
} from '../../../../../../components/table/index.js';
import {
  SdViewTabs,
  type SdViewTab,
  type SdViewTabCount,
} from '../../../../../../components/view-tabs/index.js';
import { useSdI18n } from '../../../../../../core/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { SdPageList, type SdPageListDetail } from '../../../../../layout/index.js';
import { SdPermission, useSdPermission } from '../../../../../permission/index.js';
// Only in the pattern module: the drawer that turns the parts of this screen on and off. A real screen has one setup.
import { SettingsButton } from '../../../core/pattern-shell/settings/settings-button.js';
import { useApiService, usePatternSettings } from '../../../core/pattern-runtime.js';
import { queryOf, withQuery } from '../../../core/routing/pattern-address.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { ReloadAfterChanges } from '../../../services/record-changes.js';
import { BulkResult } from '../components/bulk-result.js';
import { OrderLink } from '../components/order-link.js';
import { SummaryCards } from '../components/summary-cards.js';
import { useOrderBulk } from '../components/use-order-bulk.js';
import {
  ORDER_CHANNELS,
  ORDER_PAYMENTS,
  ORDER_STATUS_OPTIONS,
  ORDER_WAREHOUSES,
  orderStatusBadge,
  type OrderCounts,
  type OrderDto,
  type OrderStatus,
} from '../services/order.model.js';
import { OrderService } from '../services/order.service.js';

/** `SdViewTabs` keeps the open tab under this name in the address. */
const STATUS_PARAM = 'view-order-status';

/** One tab for each status, after "Tất cả". `meta.status` is what the list asks for. */
const VIEWS: readonly SdViewTab<OrderDto>[] = [
  { id: 'all', label: 'Tất cả', scope: 'system', query: { filters: [] }, meta: { status: null } },
  ...ORDER_STATUS_OPTIONS.map(({ id, name }): SdViewTab<OrderDto> => ({
    id,
    label: name,
    scope: 'system',
    query: { filters: [{ field: 'status', operator: 'EQUAL', data: id }] },
    meta: { status: id },
  })),
];

const values = (items: readonly string[]) => ({
  items: items.map((value) => ({ value })),
  valueField: 'value',
  displayField: 'value',
});

/** With tabs for the status, the column has no filter for it. A field has one place to filter. */
const columnsOf = (withTabs: boolean): SdTableColumn<OrderDto>[] => [
  {
    field: 'code',
    title: 'Mã đơn',
    type: 'string',
    width: '130px',
    sortable: true,
    cell: { templateRef: ({ item }) => <OrderLink id={item.id} code={item.code} /> },
  },
  { field: 'customer', title: 'Khách hàng', type: 'string', minWidth: '180px' },
  { field: 'channel', title: 'Kênh', type: 'values', width: '130px', option: values(ORDER_CHANNELS) },
  {
    field: 'createdAt',
    title: 'Ngày tạo',
    type: 'date',
    width: '170px',
    filter: { type: 'daterange' },
    sortable: true,
  },
  { field: 'total', title: 'Tổng tiền (₫)', type: 'number', width: '130px', sortable: true },
  {
    field: 'status',
    title: 'Trạng thái',
    type: 'values',
    width: '150px',
    option: { items: ORDER_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
    useBadge: (status) => orderStatusBadge(status as OrderStatus),
    filter: withTabs ? { disabled: true } : undefined,
  },
];

export interface ListPageProps {
  child: ReactNode;
  /** Create and update are pages. The detail opens as the settings say, or as a page with `?view=page`. */
  detail?: SdPageListDetail;
}

export default function ListPage({ child, detail }: ListPageProps) {
  const orders = useApiService(OrderService);
  const notify = useSdNotify();
  const { t } = useSdI18n();
  const { hasPermission } = useSdPermission();
  const settings = usePatternSettings();
  const { url, href, go } = usePatternRouter();
  const table = useRef<SdTableRef<OrderDto>>(null);
  const { result, dismiss, retryFailed, confirmOrders, cancelOrders } = useOrderBulk(table);

  // #region state
  /** One state for the tabs, the score cards and the request. Another status reads again from the first page. */
  const [status, setStatus] = useState<OrderStatus | null>(null);
  const [counts, setCounts] = useState<OrderCounts | 'loading' | 'error'>('loading');
  const chosen = useRef(status);
  useEffect(() => {
    if (chosen.current === status) return;
    chosen.current = status;
    table.current?.reloadFirstPage();
  }, [status]);
  // #endregion

  // An address with a status shows the tabs for this visit, without a change of the saved settings.
  const linked = queryOf(url).get(STATUS_PARAM);
  const [seenLink, setSeenLink] = useState<string | null>(null);
  const [tabsFromLink, setTabsFromLink] = useState(false);
  if (linked !== seenLink) {
    setSeenLink(linked);
    if (VIEWS.some(({ id }) => id === linked)) setTabsFromLink(true);
  }
  const showTabs = settings.tabs || tabsFromLink;
  // Turning the tabs on or off leads back to all orders.
  const [hadTabs, setHadTabs] = useState(showTabs);
  if (hadTabs !== showTabs) {
    setHadTabs(showTabs);
    if (!(showTabs && tabsFromLink)) setStatus(null);
  }
  const drawnTabs = useRef(showTabs);
  useEffect(() => {
    if (drawnTabs.current === showTabs) return;
    drawnTabs.current = showTabs;
    // The tabs are gone, but their status is still in the address. Turned on again they would open it.
    if (!showTabs && linked !== null) go(withQuery(url, { [STATUS_PARAM]: null }), { replace: true });
  }, [showTabs, linked, url, go]);

  const viewCounts = Object.fromEntries(
    VIEWS.map(({ id }): [string, SdViewTabCount] => [
      id,
      typeof counts === 'string' ? counts : counts[id as keyof OrderCounts],
    ]),
  );

  const canExport = hasPermission('PATTERN_ORDER_R_EXPORT');
  const canConfirm = hasPermission('PATTERN_ORDER_U_CONFIRM');
  const canPrint = hasPermission('PATTERN_ORDER_R_PRINT');
  const canCancel = hasPermission('PATTERN_ORDER_U_CANCEL');
  const option = useMemo<SdTableOption<OrderDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items(_: unknown, req: PagingReq<OrderDto>) {
        const filters = req.filters ?? [];
        // The numbers on tabs and cards follow the filters of the table, without the chosen status.
        orders.counts(filters).then(setCounts, () => setCounts('error'));
        return orders.list({
          ...req,
          filters: chosen.current
            ? [...filters, { field: 'status', operator: 'EQUAL', data: chosen.current }]
            : filters,
        });
      },
      sort: { enable: true },
      columns: columnsOf(showTabs),
      paginate: { pageSize: settings.pageSize, pages: [10, 20, 50] },
      selector: {
        visible: settings.selector,
        preserveSelection: true,
        actions: [
          {
            title: 'Xác nhận',
            icon: 'check',
            hidden: !canConfirm,
            click: (items) => void confirmOrders(items),
          },
          {
            title: 'In phiếu giao',
            icon: 'print',
            hidden: !canPrint,
            click: (items) => notify.info(`Đã gửi ${items.length} phiếu giao tới máy in.`),
          },
          {
            title: 'Hủy đơn',
            icon: 'cancel',
            color: 'error',
            hidden: !canCancel,
            click: (items) => void cancelOrders(items),
          },
        ],
      },
      reload: { visible: settings.footerButtons },
      export: settings.footerButtons && canExport ? { visible: 'EXCEL' } : undefined,
      config: { visible: settings.footerButtons },
      filter: {
        hideInlineFilter: !settings.inlineFilter || (settings.autoHide ? 'auto' : false),
        applyOn: settings.applyOn,
        search: {
          hideTerm: !settings.keyword,
          placeholder: 'Tìm theo mã đơn, khách hàng',
          containFields: ['code', 'customer'],
          // Only fields without a column. An `invisible` one waits in the setup of the table.
          filters: [
            ...(settings.warehouse
              ? [
                  {
                    field: 'warehouse',
                    title: 'Kho xuất',
                    type: 'values',
                    option: values(ORDER_WAREHOUSES),
                  } as const,
                ]
              : []),
            ...(settings.moreFilters
              ? ([
                  {
                    field: 'payment',
                    title: 'Thanh toán',
                    type: 'values',
                    option: values(ORDER_PAYMENTS),
                  },
                  { field: 'creator', title: 'Người tạo', type: 'string' },
                  { field: 'deliveredAt', title: 'Ngày giao', type: 'daterange' },
                  { field: 'source', title: 'Nguồn đơn', type: 'string', invisible: true },
                  { field: 'tracking', title: 'Mã vận đơn', type: 'string', invisible: true },
                  { field: 'note', title: 'Ghi chú nội bộ', type: 'string', invisible: true },
                ] as const)
              : []),
          ],
        },
      },
    }),
    [
      orders,
      notify,
      settings,
      showTabs,
      canExport,
      canConfirm,
      canPrint,
      canCancel,
      confirmOrders,
      cancelOrders,
    ],
  );

  return (
    <SdPageList
      title="Đơn hàng"
      description="Đơn bán lẻ từ mọi kênh."
      detail={detail ?? (queryOf(url).get('view') === 'page' ? 'page' : settings.detail)}
      autoCompact={settings.autoCompact}
      child={child}
      headerRight={
        <div className="sd-pattern-actions">
          <SettingsButton tabsFromLink={tabsFromLink} onTabsFromLinkChange={setTabsFromLink} />
          <SdPermission permission="PATTERN_ORDER_C_CREATE">
            <SdButton
              title="Tạo đơn hàng"
              prefixIcon="add"
              type="fill"
              color="primary"
              autoId="order-create"
              onClick={() => go(href(['order', 'create']))}
            />
          </SdPermission>
        </div>
      }
      subheader={
        showTabs && (
          <SdViewTabs
            autoId="order-status"
            syncQueryParams
            ariaLabel={t('core.module.pattern.order.status')}
            views={VIEWS}
            selectedId={status ?? 'all'}
            counts={viewCounts}
            onSdChange={(view) => setStatus((view.meta?.['status'] as OrderStatus | undefined) ?? null)}
          />
        )
      }
    >
      <ReloadAfterChanges changes={orders.changes} table={table} />
      {settings.score && (
        <SummaryCards
          counts={typeof counts === 'string' ? null : counts}
          status={status}
          onStatusChange={setStatus}
        />
      )}
      {result && <BulkResult result={result} onRetry={retryFailed} onDismiss={dismiss} />}
      <SdTable ref={table} autoId="orders" option={option} />
    </SdPageList>
  );
}
