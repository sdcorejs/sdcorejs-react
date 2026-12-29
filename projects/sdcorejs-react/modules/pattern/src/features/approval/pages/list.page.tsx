// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/approval), MIT.
import { useContext, useMemo, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { SdDataState } from '../../../../../../components/data-state/index.js';
import { SdSplitter, SdSplitterPanel } from '../../../../../../components/splitter/index.js';
import { SdTable, type SdTableOption, type SdTableRef } from '../../../../../../components/table/index.js';
import { SdHref } from '../../../../../../directives/index.js';
import { useSdViewport } from '../../../../../../services/viewport/index.js';
import { SdPageList, SdPageListMain } from '../../../../../layout/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { ApprovalInboxContext, type ApprovalInbox } from '../components/approval-inbox.js';
import {
  APPROVAL_STATUS_OPTIONS,
  approvalStatusBadge,
  type ApprovalDto,
  type ApprovalStatus,
} from '../services/approval.model.js';
import { ApprovalService } from '../services/approval.service.js';

/** Fields and handles that use the arrow keys themselves. */
const OWN_KEYS = 'input, textarea, select, [contenteditable="true"], [role="separator"]';

/** The code of a request. The style sheet gives the row of the open one its color. */
function RequestLink({ item }: { item: ApprovalDto }) {
  const { href } = usePatternRouter();
  const open = useContext(ApprovalInboxContext)?.selectedId === item.id;
  return (
    <SdHref
      className="sd-pattern-link"
      url={href(['approval', item.id])}
      aria-current={open ? 'true' : undefined}
    >
      {item.code}
    </SdHref>
  );
}

export interface ListPageProps {
  /** The panel of the open request. */
  child: ReactNode;
  selectedId: string | null;
}

/**
 * The inbox for approvals: the list at the start, the open request beside it. ↑ and ↓ move through the list. After a
 * decision the next request opens, and the list keeps its filters.
 */
export default function ListPage({ child, selectedId }: ListPageProps) {
  const approvals = useApiService(ApprovalService);
  const { href, go } = usePatternRouter();
  const table = useRef<SdTableRef<ApprovalDto>>(null);

  const inbox = useMemo<ApprovalInbox>(
    () => ({
      selectedId,
      nextOf(id) {
        const rows = table.current?.dataItems ?? [];
        const index = rows.findIndex((row) => row.id === id);
        if (index < 0) return rows[0]?.id ?? null;
        return (rows[index + 1] ?? rows[index - 1])?.id ?? null;
      },
      refresh: () => table.current?.reload(),
    }),
    [selectedId],
  );

  const option = useMemo<SdTableOption<ApprovalDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items: (_, req) => approvals.list(req),
      filter: {
        search: {
          containFields: ['code', 'title', 'requester'],
          placeholder: 'Tìm theo mã, nội dung, người đề nghị',
        },
      },
      paginate: { pageSize: 20, pages: [20, 50] },
      columns: [
        {
          field: 'code',
          title: 'Mã',
          type: 'string',
          width: '96px',
          cell: { templateRef: ({ item }) => <RequestLink item={item} /> },
        },
        { field: 'title', title: 'Nội dung', type: 'string', minWidth: '140px' },
        { field: 'amount', title: 'Số tiền (₫)', type: 'number', width: '120px' },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          width: '152px',
          option: { items: APPROVAL_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => approvalStatusBadge(status as ApprovalStatus),
          // The inbox opens with the requests that wait. Another filter shows the decided ones.
          filter: { default: 'pending' },
        },
      ],
    }),
    [approvals],
  );

  // A phone has no arrow keys.
  const { isMobile } = useSdViewport();

  function move(event: KeyboardEvent<HTMLElement>) {
    const { key, target } = event;
    if ((key !== 'ArrowDown' && key !== 'ArrowUp') || !(target instanceof Element)) return;
    // Menus and dialogs lie outside the page and have arrow keys of their own.
    if (!event.currentTarget.contains(target) || target.closest(OWN_KEYS)) return;
    const rows = table.current?.dataItems ?? [];
    const index = rows.findIndex(({ id }) => id === selectedId);
    const next = rows[index < 0 ? 0 : index + (key === 'ArrowDown' ? 1 : -1)];
    if (!rows.length) return;
    event.preventDefault();
    if (next) go(href(['approval', next.id]));
  }

  return (
    <SdPageList
      title="Phê duyệt"
      description={'Đề nghị thanh toán chờ xử lý.' + (isMobile ? '' : ' Dùng ↑ ↓ để chuyển mục.')}
      detail="none"
    >
      <SdPageListMain>
        <ApprovalInboxContext value={inbox}>
          <div className="sd-pattern-approval" data-open={child ? '' : undefined} onKeyDown={move}>
            <SdSplitter storageKey="sd-pattern.approval.splitter">
              {/* The list has a width in pixels. The request gets the rest. */}
              <SdSplitterPanel
                panelId="list"
                size={520}
                unit="px"
                minSize={360}
                maxSize={760}
                aria-label="Danh sách đề nghị"
              >
                <div className="sd-pattern-approval__list">
                  <SdTable ref={table} autoId="approval-list" option={option} />
                </div>
              </SdSplitterPanel>
              <SdSplitterPanel panelId="detail" size={1} aria-label="Chi tiết đề nghị">
                <div className="sd-pattern-approval__detail">
                  {child ?? (
                    <SdDataState
                      state="empty"
                      icon="inbox"
                      title="Chọn một mục"
                      message="Chọn một đề nghị bên trái để xem chi tiết và xử lý."
                    />
                  )}
                </div>
              </SdSplitterPanel>
            </SdSplitter>
          </div>
        </ApprovalInboxContext>
      </SdPageListMain>
    </SdPageList>
  );
}
