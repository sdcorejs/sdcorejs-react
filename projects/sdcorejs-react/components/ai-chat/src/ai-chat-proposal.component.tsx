// Adapted from SDCoreJS Angular v19 at 085d4788d (components/ai-chat/src/ai-chat.component), MIT.
import { useId } from 'react';
import { SdHref } from '../../../directives/index.js';
import { useNavigation } from '../../../core/navigation.js';
import { SdButton } from '../../button/index.js';
import {
  GlyphArrowRight,
  GlyphArrowUpRight,
  GlyphCircleAlert,
  GlyphCircleCheck,
  GlyphCircleMinus,
  GlyphFilePenLine,
  GlyphUndo2,
} from '../../icon/src/lucide.js';
import { keyOf, type AiChatChannel, type ChatState } from './ai-chat.channel.js';
import type { Translate } from './ai-chat.labels.js';
import { otherRoute, safeAiLink } from './ai-chat.links.js';
import type { SdAiChange, SdAiMessage, SdAiProposal } from './ai-chat.model.js';

export interface ProposalActions {
  /** Checks what is on the page before it applies, unless `force` is set. */
  apply(message: SdAiMessage, proposal: SdAiProposal, force: boolean): void;
  undo(message: SdAiMessage, proposal: SdAiProposal): void;
  reveal(messageId: string, proposalId: string, key: string): void;
  /** Saves the drafts on the page. Missing when the page can not do that from here. */
  save?: () => void;
}

interface ChatProposalProps {
  message: SdAiMessage;
  proposal: SdAiProposal;
  channel: AiChatChannel;
  state: ChatState;
  /** Nothing can be applied. */
  disabled: boolean;
  /** Something on the page is not as the assistant saw it. */
  isConflict: boolean;
  t: Translate;
  actions: ProposalActions;
  onSkip: (isSkipped: boolean) => void;
}

/** Changes that the assistant suggests for the page. The page applies and saves them. */
export function ChatProposal({
  message,
  proposal,
  channel,
  state: { details },
  disabled,
  isConflict,
  t,
  actions,
  onSkip,
}: ChatProposalProps) {
  const id = useId();
  const { url } = useNavigation();
  const { changes, title, targetLabel } = proposal;
  const key = keyOf(message.id, proposal.id);
  const state = details.proposals.get(key) ?? 'pending';
  const isBusy = details.pending.has(key) || message.status !== 'done';
  const selected = channel.selectedChanges(message.id, proposal);
  const applied = details.applied.get(key) ?? [];
  const isOpen = state === 'pending' || state === 'undone';
  const elsewhere = otherRoute(proposal.targetRoute, url);
  const hasBoxes = isOpen && (changes.length > 1 || changes.some((change) => change.selected === false));
  const isSaveable = state === 'used' && actions.save;

  const applyLabel =
    changes.length === 1
      ? t('apply')
      : selected.length === changes.length
        ? t('apply-all', { n: selected.length })
        : t('apply-count', { n: selected.length });

  return (
    <section
      className="sd-ai-chat-proposal"
      data-part="proposal"
      data-state={state}
      aria-labelledby={id + 'title'}
    >
      <div className="sd-ai-chat-proposal__title" id={id + 'title'}>
        <GlyphFilePenLine />
        <span>
          {title || t('proposal')}
          {changes.length > 1 && ' · ' + t('changes', { n: changes.length })}
        </span>
      </div>
      <div className="sd-ai-chat-proposal__body">
        {changes.map((change) => {
          const isApplied = applied.some((item) => item.key === change.key);
          const result = details.results.get(key)?.find((item) => item.key === change.key);
          const isRefused = result?.ok === false;
          const Outcome = isRefused ? GlyphCircleAlert : isApplied ? GlyphCircleCheck : GlyphCircleMinus;
          return (
            <div
              key={change.key}
              className="sd-ai-chat-proposal__change"
              data-omitted={(state === 'used' && !isApplied) || undefined}
            >
              <label>
                {hasBoxes ? (
                  <input
                    type="checkbox"
                    disabled={isBusy}
                    checked={selected.includes(change)}
                    onChange={() => channel.toggleChange(message, proposal, change.key)}
                  />
                ) : (
                  (state === 'used' || state === 'saved') && <Outcome />
                )}
                <span>
                  <small>
                    {change.label}
                    {(change.op || changes.length > 1) && (
                      <>
                        {' '}
                        <span className="sd-ai-chat-proposal__operation">{t(change.op ?? 'change')}</span>
                      </>
                    )}
                  </small>
                  <Values change={change} />
                  {isRefused && (
                    <small data-error>
                      {t('apply-failed', { reason: result.reason || t('failed-change') })}
                    </small>
                  )}
                </span>
              </label>
              <SdButton
                size="sm"
                type="text"
                prefixIcon={<GlyphArrowUpRight />}
                tooltip={t('reveal') + ': ' + change.label}
                onClick={() => actions.reveal(message.id, proposal.id, change.key)}
              />
            </div>
          );
        })}
        {state === 'used' && (
          <div className="sd-ai-chat-proposal__applied">
            <GlyphCircleCheck />
            <span>{applied.length > 1 ? t('used-count', { k: applied.length }) : t('used')}</span>
            <SdButton
              size="sm"
              type="outline"
              prefixIcon={<GlyphUndo2 />}
              title={t('undo')}
              disabled={isBusy}
              onClick={() => actions.undo(message, proposal)}
            />
          </div>
        )}
        {isSaveable && (
          <div className="sd-ai-chat__warning">
            <span>{t('unsaved')}</span>
            <SdButton size="sm" type="fill" color="primary" title={t('save')} onClick={actions.save} />
          </div>
        )}
        {state === 'saved' && (
          <div className="sd-ai-chat-proposal__applied">
            <GlyphCircleCheck />
            <span>{t('saved')}</span>
          </div>
        )}
        {state === 'discarded' && (
          <div className="sd-ai-chat__warning">
            <span>{t('discarded')}</span>
          </div>
        )}
        {state === 'skipped' && (
          <div className="sd-ai-chat-proposal__skipped">
            <span>{t('skipped')}</span>
            <SdButton
              size="sm"
              type="text"
              title={t('revisit')}
              disabled={isBusy}
              onClick={() => onSkip(false)}
            />
          </div>
        )}
        {isOpen && elsewhere && (
          <SdHref className="sd-ai-chat__action" url={elsewhere}>
            {t('open-route', { name: targetLabel || elsewhere })}
          </SdHref>
        )}
        {isOpen && !elsewhere && (
          <>
            {isConflict && (
              <div className="sd-ai-chat__warning" role="alert">
                <span>{t('conflict')}</span>
              </div>
            )}
            <div className="sd-ai-chat-proposal__actions">
              <SdButton
                size="sm"
                block
                type="outline"
                title={t('skip')}
                disabled={isBusy}
                onClick={() => onSkip(true)}
              />
              <SdButton
                size="sm"
                block
                type="fill"
                color="primary"
                title={isConflict ? t('force') : applyLabel}
                // An address that is not safe leads nowhere, so nobody can say where the proposal belongs.
                disabled={
                  isBusy ||
                  disabled ||
                  !selected.length ||
                  (!!proposal.targetRoute && !safeAiLink(proposal.targetRoute))
                }
                onClick={() => actions.apply(message, proposal, isConflict)}
              />
            </div>
          </>
        )}
      </div>
    </section>
  );
}

/** The old value, an arrow and the new one. */
function Values({ change: { op, from, to } }: { change: SdAiChange }) {
  return (
    <span className="sd-ai-chat-proposal__values">
      {op !== 'add' && <del>{from}</del>}
      {op !== 'add' && op !== 'remove' && (
        <>
          {' '}
          <GlyphArrowRight />{' '}
        </>
      )}
      {op !== 'remove' && <strong>{to}</strong>}
    </span>
  );
}
