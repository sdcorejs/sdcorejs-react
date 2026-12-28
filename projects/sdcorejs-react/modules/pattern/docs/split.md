# Split

Danh sách và chi tiết cạnh nhau để xử lý nhanh từng mục: `SdPageList detail="none"` + `SdSplitter` + route con `:id` trong panel phải. Route mẫu: `/pattern/approval`, `/pattern/approval/:id`.

## Khi nào dùng / khi nào không

- Dùng cho hộp xử lý: người dùng đi qua từng mục, duyệt hoặc từ chối, rồi sang mục kế.
- Xem chi tiết thỉnh thoảng: dùng [drawer](drawer.md) hoặc [detail](detail.md).

## Code mẫu

<!-- @source features/approval/pages/list.page.tsx -->
```tsx
import { useContext, useMemo, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdSplitter, SdSplitterPanel } from '@sdcorejs/react/components/splitter';
import { SdTable, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table';
import { SdHref } from '@sdcorejs/react/directives';
import { useSdViewport } from '@sdcorejs/react/services/viewport';
import { SdPageList, SdPageListMain } from '@sdcorejs/react/modules/layout';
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
```

Panel chi tiết: mục cũ còn trên màn tới khi mục mới tải xong; xử lý xong thì tự mở mục kế trong danh sách đang lọc:

<!-- @source features/approval/components/approval-panel.tsx -->
```tsx
import { useContext, useState } from 'react';
import { SdBadge } from '@sdcorejs/react/components/badge';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';
import { SdHref } from '@sdcorejs/react/directives';
import { sdEmpty, useSdFormat } from '@sdcorejs/react/pipes';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdIcon } from '@sdcorejs/react/modules/icon';
import { SdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RECORD_TIMEOUT, recordOf } from '../../../core/routing/pattern-record.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { apiErrorMessage, apiErrorStatus } from '../../../utils/api-error.js';
import { useResource } from '../../../utils/use-resource.js';
import { approvalStatusBadge, type ApprovalDto } from '../services/approval.model.js';
import { ApprovalService } from '../services/approval.service.js';
import { ApprovalInboxContext } from './approval-inbox.js';

/**
 * A payment request beside the list. The last request stays on the screen until the next one is there, so moving through
 * the list does not flicker.
 */
export function ApprovalPanel({ id }: { id: string }) {
  const approvals = useApiService(ApprovalService);
  const { state, value, error, reload, set } = useResource(id, (signal) =>
    recordOf(id, approvals.detail(id, { signal, timeout: RECORD_TIMEOUT })),
  );
  const [shown, setShown] = useState(value);
  if (value && value !== shown) setShown(value);
  if (state === 'error') {
    const status = apiErrorStatus(error);
    return (
      <SdDataState
        state={status === 404 ? 'not-found' : status === 403 ? 'forbidden' : 'error'}
        retryable={status !== 404 && status !== 403}
        onRetry={reload}
      />
    );
  }
  if (!shown) return <SdDataState state="loading" />;
  return <Request key={shown.id} item={shown} busy={state === 'loading'} onChange={set} />;
}

interface RequestProps {
  item: ApprovalDto;
  /** Another request is on its way. */
  busy: boolean;
  onChange: (item: ApprovalDto) => void;
}

function Request({ item, busy, onChange }: RequestProps) {
  const approvals = useApiService(ApprovalService);
  const inbox = useContext(ApprovalInboxContext);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const { datetime, number } = useSdFormat();
  const [pending, setPending] = useState(false);

  /** Returns the reason for a rejection. Throws when the user says no. */
  async function ask(action: 'approve' | 'reject'): Promise<string | undefined> {
    if (action === 'reject')
      return confirm.withInput(`Từ chối ${item.code}. Lý do được gửi cho ${item.requester}.`, {
        title: 'Từ chối đề nghị',
        label: 'Lý do từ chối',
        required: true,
        maxlength: 200,
        yesTitle: 'Từ chối',
        noTitle: 'Không',
        yesButtonColor: 'warning',
      });
    await confirm.confirm(`Duyệt ${item.code}: ${item.title}?`, {
      title: 'Duyệt đề nghị',
      yesTitle: 'Duyệt',
      noTitle: 'Không',
    });
    return undefined;
  }

  /** Decides, then opens the next request of the list as it is filtered now. */
  async function decide(action: 'approve' | 'reject') {
    let reason: string | undefined;
    try {
      reason = await ask(action);
    } catch {
      return;
    }
    setPending(true);
    try {
      const next = inbox?.nextOf(item.id);
      onChange(await approvals[action]({ id: item.id, reason }));
      notify.success((action === 'approve' ? 'Đã duyệt ' : 'Đã từ chối ') + item.code + '.');
      inbox?.refresh();
      go(href(next ? ['approval', next] : ['approval']));
    } catch (error) {
      notify.error(apiErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

  const blocked = pending || busy;
  return (
    <article className="sd-pattern-approval__request" aria-label={'Đề nghị ' + item.code} aria-busy={busy}>
      <header className="sd-pattern-approval__header">
        <div className="sd-pattern-two-lines">
          {/* On a phone the request takes the place of the list. */}
          <SdHref className="sd-pattern-approval__back sd-pattern-link" url={href(['approval'])}>
            <SdIcon name="arrow_back" /> Danh sách
          </SdHref>
          <div className="sd-pattern-actions">
            <div className="sd-pattern-approval__title" role="heading" aria-level={2}>
              {`${item.code} · ${item.title}`}
            </div>
            <SdBadge {...approvalStatusBadge(item.status)} />
          </div>
          <small>{`${item.requester} · ${item.department}`}</small>
        </div>
        {item.status === 'pending' && (
          <div className="sd-pattern-actions">
            <SdPermission permission="PATTERN_APPROVAL_U_REJECT">
              <SdButton
                title="Từ chối"
                prefixIcon="close"
                type="light"
                color="warning"
                autoId="approval-reject"
                disabled={blocked}
                onClick={() => void decide('reject')}
              />
            </SdPermission>
            <SdPermission permission="PATTERN_APPROVAL_U_APPROVE">
              <SdButton
                title="Duyệt"
                prefixIcon="check"
                type="fill"
                color="success"
                autoId="approval-approve"
                disabled={blocked}
                onClick={() => void decide('approve')}
              />
            </SdPermission>
          </div>
        )}
      </header>
      <SdSection title="Thông tin đề nghị">
        <SdSectionItem label="Số tiền (₫)">{number(item.amount, 0)}</SdSectionItem>
        <SdSectionItem label="Ngày gửi">{datetime(item.submittedAt)}</SdSectionItem>
        <SdSectionItem label="Ghi chú">{sdEmpty(item.note)}</SdSectionItem>
        <SdSectionItem label="Lý do từ chối">{sdEmpty(item.reason)}</SdSectionItem>
      </SdSection>
    </article>
  );
}
```

Danh sách cho panel biết mục kế và cách tải lại qua một context:

<!-- @source features/approval/components/approval-inbox.ts -->
```ts
import { createContext } from 'react';

/** What the panel of a request knows about the list beside it. */
export interface ApprovalInbox {
  readonly selectedId: string | null;
  /** The row after `id` on the page, or the one before it for the last row. Null when there is no other. */
  readonly nextOf: (id: string) => string | null;
  /** Reads the list again, with the same filters and on the same page. */
  readonly refresh: () => void;
}

export const ApprovalInboxContext = createContext<ApprovalInbox | null>(null);
```

<!-- @source features/approval/routes.tsx -->
```tsx
import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';
import { ApprovalPanel } from './components/approval-panel.js';

const ListPage = lazy(() => import('./pages/list.page.js'));

/** The detail has an address of its own and shows beside the list. */
export const routes: readonly PatternRoute[] = [
  {
    path: '',
    permission: 'PATTERN_APPROVAL_R_LIST',
    render: ({ child, openParams }) => <ListPage child={child} selectedId={openParams?.['id'] ?? null} />,
    children: [
      {
        path: ':id',
        permission: 'PATTERN_APPROVAL_R_DETAIL',
        // One panel for all requests: moving to the next one does not start it again.
        render: ({ params: { id = '' } }) => <ApprovalPanel id={id} />,
      },
    ],
  },
];
```

## Quy tắc

- MUST dùng `detail="none"` và tự đặt màn con vào panel phải. Bọc `SdSplitter` trong `SdPageListMain` để vùng chia đôi lấp phần còn lại của trang.
- MUST hiện trạng thái trống ("Chọn một mục") khi chưa mở mục nào.
- MUST cho ↑ ↓ chuyển mục khi focus không ở ô nhập hay thanh kéo; tô nền dòng đang mở.
- MUST giữ bộ lọc, trang và vị trí cuộn khi chuyển mục và sau khi xử lý; tải lại bằng `reload()`.
- MUST cho panel danh sách bề rộng px (`unit="px"`) với `minSize`/`maxSize` px, panel chi tiết không có `unit` nhận phần còn lại; nội dung của panel cao 100% để bảng lấp chiều cao và paginator luôn hiện.
- SHOULD lưu bề rộng panel (`storageKey` của `SdSplitter`).
- SHOULD dưới 768px cho chi tiết thay hẳn danh sách, có liên kết quay lại.

## Lỗi hay gặp

- Để `SdPageList` mặc định (`detail="page"`): màn con hiện thay chỗ cả danh sách, không còn cạnh nhau.
- Đưa ID đang mở vào `option` của bảng để tô nền: mỗi lần chuyển mục là một option mới, bảng tải lại. Đọc ID qua context trong ô, hoặc tô nền bằng CSS.
- Dựng lại panel cho mỗi ID: màn nhấp nháy khi giữ ↓. Giữ panel, chỉ đổi dữ liệu.
- Đặt `minSize={360}` lên panel không có `unit="px"` để giữ chỗ cho chi tiết: với panel chia theo tỉ lệ, `minSize` là trọng số chứ không phải px, nên không kéo được. Giới hạn bằng `maxSize` px của panel danh sách.
- Chọn mục kế sau khi đã tải lại danh sách: mục vừa xử lý đã biến mất khỏi bộ lọc, vị trí kế bị lệch. Lấy mục kế trước khi tải lại.
