// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/approval), MIT.
import { useContext, useState } from 'react';
import { SdBadge } from '../../../../../../components/badge/index.js';
import { SdButton } from '../../../../../../components/button/index.js';
import { SdDataState } from '../../../../../../components/data-state/index.js';
import { SdSection, SdSectionItem } from '../../../../../../components/section/index.js';
import { SdHref } from '../../../../../../directives/index.js';
import { sdEmpty, useSdFormat } from '../../../../../../pipes/index.js';
import { useSdConfirm } from '../../../../../../services/confirm/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { SdIcon } from '../../../../../icon/index.js';
import { SdPermission } from '../../../../../permission/index.js';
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
