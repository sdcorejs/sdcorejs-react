// Adapted from SDCoreJS Angular v19 at 085d4788d (components/ai-chat/src/ai-chat.component), MIT.
import { useState, type ReactNode } from 'react';
import { useSdFormat } from '../../../pipes/index.js';
import { SdTooltip } from '../../../directives/index.js';
import { SdButton } from '../../button/index.js';
import {
  GlyphBan,
  GlyphCheck,
  GlyphChevronDown,
  GlyphChevronUp,
  GlyphCircle,
  GlyphCircleAlert,
  GlyphCircleCheck,
  GlyphCircleStop,
  GlyphCopy,
  GlyphDownload,
  GlyphFileText,
  GlyphHourglass,
  GlyphLockKeyhole,
  GlyphPin,
  GlyphRefreshCw,
  GlyphThumbsDown,
  GlyphThumbsUp,
} from '../../icon/src/lucide.js';
import { keyOf, type AiChatChannel, type ChatState, type SendOptions } from './ai-chat.channel.js';
import type { SdAiChatLabel, Translate } from './ai-chat.labels.js';
import { safeAiLink } from './ai-chat.links.js';
import type {
  SdAiAuthor,
  SdAiCapability,
  SdAiFeedback,
  SdAiLimit,
  SdAiMessage,
  SdAiPart,
  SdAiSource,
} from './ai-chat.model.js';
import { ChatAsk } from './ai-chat-ask.component.js';
import { ChatProposal, type ProposalActions } from './ai-chat-proposal.component.js';
import { RadioGroup } from './ai-chat-radio.js';
import { ChatText } from './ai-chat-text.component.js';

/** What the messages need of the chat around them. */
export interface ChatFrame {
  readonly channel: AiChatChannel;
  readonly state: ChatState;
  readonly t: Translate;
  readonly can: (capability: SdAiCapability) => boolean;
  /** The assistant can not be asked. */
  readonly disabled: boolean;
  /** Proposals are not shown. */
  readonly readonly: boolean;
  readonly options: SendOptions;
  readonly blocks: Readonly<Record<string, (data: unknown) => ReactNode>>;
  readonly proposals: ProposalActions;
  readonly conflict: string | null;
  setConflict(key: string | null): void;
  copy(text: string): void;
  showImage(name: string, url: string): void;
  /** An answer to a question was sent. */
  onAnswered(): void;
  onFeedback(feedback: SdAiFeedback): void;
  onSourceClick(messageId: string, source: SdAiSource): void;
  onLimitAction(messageId: string, limit: SdAiLimit): void;
}

const CAPABILITIES: Partial<Record<SdAiPart['type'], readonly SdAiCapability[]>> = {
  steps: ['show-steps'],
  sources: ['cite'],
  choices: ['ask-back'],
  ask: ['ask-back'],
  table: ['show-table'],
  file: ['generate-file'],
  proposal: ['propose', 'fill-form', 'run-action'],
};

/** The parts that this chat can show. Another one becomes its `fallbackText`. */
export function visibleParts({ parts }: SdAiMessage, { can, blocks, readonly, t }: ChatFrame): SdAiPart[] {
  return parts.flatMap((part): SdAiPart[] => {
    if (part.type === 'proposal' && readonly) return [{ type: 'text', markdown: t('readonly-proposal') }];
    const isShown =
      part.type === 'custom'
        ? can(part.block as SdAiCapability) && !!blocks[part.block]
        : (CAPABILITIES[part.type]?.some(can) ?? true);
    if (isShown) return [part];
    return part.fallbackText ? [{ type: 'text', markdown: part.fallbackText }] : [];
  });
}

export const sizeText = (bytes: number): string =>
  bytes < 1024
    ? `${bytes} B`
    : bytes < 1024 ** 2
      ? `${(bytes / 1024).toFixed(1)} KB`
      : `${(bytes / 1024 ** 2).toFixed(1)} MB`;

/** The first letters of the first and the last name. */
const initials = (name: string): string => {
  const words = name.trim().split(/\s+/u).filter(Boolean);
  const ends = words.length > 1 ? [words[0]!, words.at(-1)!] : words;
  return ends
    .map((word) => Array.from(word)[0])
    .join('')
    .toLocaleUpperCase();
};

export function Avatar({ name, src }: { name: string; src?: string }) {
  const url = safeAiLink(src);
  return (
    <span className="sd-ai-chat__avatar" aria-hidden="true">
      {url ? <img src={url} alt="" /> : name.slice(0, 1)}
    </span>
  );
}

export const Spinner = () => <span className="sd-ai-chat__spinner" aria-hidden="true" />;

/** A small picture that opens a large one. */
export function Thumbnail({ name, url, onOpen }: { name: string; url: string; onOpen: () => void }) {
  return (
    <button type="button" className="sd-ai-chat__thumbnail" aria-label={name} onClick={onOpen}>
      <img src={url} alt="" />
    </button>
  );
}

const LONG = 560;

/** What a user wrote. `author` is somebody else in the same conversation. */
export function UserMessage({
  message,
  author,
  frame: { t, showImage },
}: {
  message: SdAiMessage;
  author: SdAiAuthor | undefined;
  frame: ChatFrame;
}) {
  const format = useSdFormat();
  const [isFull, setFull] = useState(false);
  const url = safeAiLink(author?.avatar);
  return (
    <article className="sd-ai-chat__user" data-peer={!!author || undefined} data-role="user-msg">
      {author && (
        <>
          <span className="sd-ai-chat__peer" aria-hidden="true">
            {url ? <img src={url} alt="" /> : initials(author.name)}
          </span>
          <small>
            {author.name} ·{' '}
            <time dateTime={message.createdAt}>{format.date(message.createdAt, 'HH:mm')}</time>
          </small>
        </>
      )}
      {message.pins?.map((pin) => (
        <span key={pin.kind + ':' + pin.id} className="sd-ai-chat__pin">
          <GlyphPin />
          <span>
            {pin.label} {pin.version}
          </span>
        </span>
      ))}
      {message.attachments?.map(({ id, name, mime, href, size }) => {
        const image = mime.startsWith('image/') && safeAiLink(href);
        return (
          <div key={id} className="sd-ai-chat__file">
            {image ? (
              <Thumbnail name={name} url={image} onOpen={() => showImage(name, image)} />
            ) : (
              <GlyphFileText />
            )}
            <span>
              {name} <small>{sizeText(size)}</small>
            </span>
          </div>
        );
      })}
      {message.masked && (
        <span className="sd-ai-chat__masked">
          <GlyphLockKeyhole /> {t('masked')}
        </span>
      )}
      {message.parts.map((part, index) => {
        if (part.type !== 'text' || !part.markdown) return null;
        const isLong = part.markdown.length > LONG;
        return (
          <div key={index} className="sd-ai-chat__said">
            <div className="sd-ai-chat__bubble" data-cut={(isLong && !isFull) || undefined}>
              {part.markdown}
            </div>
            {isLong && (
              <SdButton
                size="sm"
                type="text"
                title={t(isFull ? 'less' : 'more')}
                onClick={() => setFull((old) => !old)}
              />
            )}
          </div>
        );
      })}
    </article>
  );
}

const REASONS: readonly SdAiChatLabel[] = ['feedback-0', 'feedback-1', 'feedback-2', 'feedback-3'];
const STATUS_LABELS: Partial<Record<string, SdAiChatLabel>> = {
  reading: 'reading',
  generating: 'generating',
  saving: 'saving',
  reconnecting: 'reconnecting',
};

/** What the assistant answered, with what the user can do with it. */
export function Answer({
  message,
  name,
  avatar,
  frame,
  actions,
}: {
  message: SdAiMessage;
  name: string;
  avatar?: string;
  frame: ChatFrame;
  /** Own buttons behind those of the chat. */
  actions: ((message: SdAiMessage) => ReactNode) | undefined;
}) {
  const { channel, state, t, can, disabled, options } = frame;
  const { id, status, parts } = message;
  const isRunning = status === 'running';
  const hasSteps = can('show-steps') && parts.some(({ type }) => type === 'steps');
  const progress = STATUS_LABELS[state.streamStatus ?? ''];
  const isReplayable = !disabled && !state.running && channel.canReplay(message);
  const first = parts[0]?.type;
  const isWorthActions =
    status === 'done' &&
    (parts.length > 1 ||
      (!!first && ['text', 'file', 'table', 'sources', 'proposal'].includes(first)) ||
      (first === 'custom' && !!actions));
  return (
    <article className="sd-ai-chat__answer" data-role="ai-msg" data-status={status}>
      <Avatar name={name} src={avatar} />
      <div className="sd-ai-chat__parts">
        {isRunning && !hasSteps && (progress || !parts.length) && (
          <span className="sd-ai-chat__status" role="status">
            <Spinner /> {t(progress ?? 'working')}
          </span>
        )}
        {visibleParts(message, frame).map((part, index) => (
          <Part key={index} part={part} message={message} frame={frame} />
        ))}
        {status === 'stopped' && (
          <div className="sd-ai-chat__stopped">
            <GlyphCircleStop />
            <span>{t('stopped')}</span>
            <SdButton
              size="sm"
              type="text"
              title={t('retry')}
              disabled={!isReplayable}
              onClick={() => channel.retry(id, options.notice)}
            />
          </div>
        )}
        {isWorthActions && <AnswerActions message={message} frame={frame} actions={actions} />}
      </div>
    </article>
  );
}

/** The text of an answer for the clipboard. */
function textOf(message: SdAiMessage, frame: ChatFrame): string {
  return visibleParts(message, frame)
    .flatMap((part) => {
      if (part.type === 'text') return part.markdown;
      if (part.type === 'table') return [part.head, ...part.rows].map((cells) => cells.join('\t')).join('\n');
      if (part.type !== 'sources') return [];
      return part.items
        .map(({ n, label, href }) => {
          const link = safeAiLink(href);
          return `[${n}] ${label}${link ? ' · ' + link : ''}`;
        })
        .join('\n');
    })
    .join('\n\n');
}

function AnswerActions({
  message,
  frame,
  actions,
}: {
  message: SdAiMessage;
  frame: ChatFrame;
  actions: ((message: SdAiMessage) => ReactNode) | undefined;
}) {
  const { channel, state, t, disabled, options, copy, onFeedback } = frame;
  const { id } = message;
  const vote = state.details.feedback.get(id);
  const give = (value: 'up' | 'down', reason?: string) =>
    onFeedback({ messageId: id, value: !reason && vote?.value === value ? null : value, reason });
  return (
    <>
      <div className="sd-ai-chat__actions">
        <SdButton
          size="sm"
          type="text"
          prefixIcon={<GlyphCopy />}
          tooltip={t('copy')}
          onClick={() => copy(textOf(message, frame))}
        />
        {channel.canRegenerate(id) && (
          <SdButton
            size="sm"
            type="text"
            prefixIcon={<GlyphRefreshCw />}
            tooltip={t('regenerate')}
            disabled={disabled || state.running}
            onClick={() => channel.regenerate(id, options.notice)}
          />
        )}
        {(['up', 'down'] as const).map((value) => (
          <SdTooltip key={value} content={t(value)}>
            <button
              type="button"
              className="sd-ai-chat__vote"
              aria-label={t(value)}
              aria-pressed={vote?.value === value}
              onClick={() => give(value)}
            >
              {value === 'up' ? <GlyphThumbsUp /> : <GlyphThumbsDown />}
            </button>
          </SdTooltip>
        ))}
        {actions?.(message)}
        {vote?.value && <small>{t('thanks')}</small>}
      </div>
      {vote?.value === 'down' && (
        <div className="sd-ai-chat__reasons">
          {REASONS.map((label) => (
            <button
              key={label}
              type="button"
              className="sd-ai-chat__chip"
              aria-pressed={vote.reason === t(label)}
              onClick={() => give('down', t(label))}
            >
              {t(label)}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function Part({ part, message, frame }: { part: SdAiPart; message: SdAiMessage; frame: ChatFrame }) {
  const { channel, state, t, can, disabled, options } = frame;
  const { details, running, messages } = state;
  const isLast = messages.at(-1)?.id === message.id;
  const isLocked = running || disabled || !!details.limit;
  switch (part.type) {
    case 'text':
      return (
        <div className="sd-ai-chat__bubble" data-part="text">
          <ChatText
            markdown={part.markdown}
            citations={can('cite') ? (part.citations ?? []) : []}
            copyLabel={t('copy')}
            onCopy={frame.copy}
          />
        </div>
      );
    case 'steps':
      return <Steps part={part} message={message} frame={frame} />;
    case 'sources':
      return (
        <div className="sd-ai-chat__sources" data-part="sources">
          {part.items.map((source) => {
            const { n, label, href } = source;
            const url = safeAiLink(href);
            const content = (
              <>
                <span>{n}</span> {label}
              </>
            );
            if (url)
              return (
                <a key={n} href={url} target="_blank" rel="noopener noreferrer">
                  {content}
                </a>
              );
            // An address that is not safe is no link and no button.
            if (href) return <span key={n}>{content}</span>;
            return (
              <button key={n} type="button" onClick={() => frame.onSourceClick(message.id, source)}>
                {content}
              </button>
            );
          })}
        </div>
      );
    case 'ask': {
      const key = keyOf(message.id, part.id);
      const isSubmitted = details.submitted.has(key);
      return (
        <div className="sd-ai-chat__bubble" data-part="ask">
          <ChatAsk
            ask={part}
            answers={details.answers.get(key) ?? []}
            submitted={isSubmitted}
            closed={!isLast || isSubmitted}
            busy={isLocked}
            t={t}
            onAnswer={(answer) => channel.setAnswer(message.id, part, answer)}
            onSubmit={() => {
              if (channel.submitAnswers(message.id, part, options)) frame.onAnswered();
            }}
          />
        </div>
      );
    }
    case 'choices': {
      const picked = details.choices.get(message.id);
      return (
        <div className="sd-ai-chat__bubble" data-part="choices">
          <div>{part.question}</div>
          <RadioGroup
            className="sd-ai-chat__options"
            label={part.question}
            picked={picked}
            disabled={!isLast || isLocked}
            options={part.options.map(({ id, label }) => ({
              value: id,
              content: (
                <>
                  {picked === id ? <GlyphCircleCheck /> : <GlyphCircle />}
                  <span>{label}</span>
                </>
              ),
            }))}
            onPick={(id) => {
              const option = part.options.find((item) => item.id === id);
              if (option && channel.pickChoice(message.id, option, options)) frame.onAnswered();
            }}
          />
        </div>
      );
    }
    case 'limit': {
      const { action, retryAt, code, text } = part;
      const answer = action && details.limitActions.get(keyOf(message.id, action.id));
      return (
        <div className="sd-ai-chat__limit" data-part="limit" role="status">
          {code === 'quota' ? <GlyphHourglass /> : <GlyphBan />}
          <div>
            <div>{text}</div>
            {retryAt && <small>{t('retry-at', { time: retryAt })}</small>}
            {action &&
              (answer === 'done' ? (
                <small>
                  <GlyphCheck /> {action.doneLabel || t('request-sent')}
                </small>
              ) : (
                <SdButton
                  size="sm"
                  type="outline"
                  title={action.label}
                  disabled={answer === 'pending'}
                  onClick={() => frame.onLimitAction(message.id, part)}
                />
              ))}
          </div>
        </div>
      );
    }
    case 'table':
      return (
        <div
          className="sd-ai-chat__table"
          data-part="table"
          tabIndex={0}
          role="region"
          aria-label={t('table')}
        >
          <table>
            <thead>
              <tr>
                {part.head.map((heading, index) => (
                  <th key={index} scope="col">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {part.rows.map((row, at) => (
                <tr key={at}>
                  {row.map((value, index) => (
                    <td key={index} data-tone={part.cellTone?.[at]?.[index]}>
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'file': {
      const url = safeAiLink(part.href);
      return (
        <div className="sd-ai-chat__file" data-part="file">
          <span className="sd-ai-chat__file-icon">
            <GlyphFileText />
          </span>
          <span>
            <strong>{part.name}</strong> <small>{part.meta}</small>
          </span>
          {url && (
            <>
              <a
                className="sd-ai-chat__action"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('open') + ' ' + part.name}
              >
                {t('open')}
              </a>
              <SdTooltip content={t('download')}>
                <a
                  className="sd-ai-chat__action"
                  href={url}
                  download={part.name}
                  aria-label={t('download') + ' ' + part.name}
                >
                  <GlyphDownload />
                </a>
              </SdTooltip>
            </>
          )}
        </div>
      );
    }
    case 'error': {
      const { code, text, retryAt, retryable } = part;
      const isQuota = code === 'quota';
      return (
        <div className="sd-ai-chat__error" data-part="error">
          <GlyphCircleAlert />
          <div>
            <div>
              {isQuota ? t('quota') : t('failed') + ' ' + text}
              {isQuota && retryAt && ' ' + t('retry-at', { time: retryAt })}
            </div>
            {retryable && !isQuota && channel.lastAnswer?.id === message.id && (
              <SdButton
                size="sm"
                type="outline"
                title={t('retry')}
                disabled={disabled || running || !channel.canReplay(message)}
                onClick={() => channel.retry(message.id, options.notice)}
              />
            )}
          </div>
        </div>
      );
    }
    case 'proposal': {
      const key = keyOf(message.id, part.id);
      return (
        <ChatProposal
          message={message}
          proposal={part}
          channel={channel}
          state={state}
          disabled={disabled}
          isConflict={frame.conflict === key}
          t={t}
          actions={frame.proposals}
          onSkip={(isSkipped) => {
            frame.setConflict(null);
            channel.setProposal(message.id, part.id, isSkipped ? 'skipped' : 'pending');
          }}
        />
      );
    }
    case 'custom':
      return <div data-part={part.block}>{frame.blocks[part.block]?.(part.data)}</div>;
  }
}

/** What the assistant does, step by step. Open while it works. */
function Steps({
  part: { items, current, phase },
  message: { status },
  frame: { state, t },
}: {
  part: Extract<SdAiPart, { type: 'steps' }>;
  message: SdAiMessage;
  frame: ChatFrame;
}) {
  const [wanted, setWanted] = useState<boolean>();
  const isRunning = status === 'running';
  const isOpen = wanted ?? isRunning;
  const { streamStatus } = state;
  const isLost = streamStatus === 'reconnecting' || (phase === 'reconnecting' && streamStatus !== 'resumed');
  const label = isRunning
    ? isLost
      ? t('reconnecting')
      : `${t('working')} · ${t('step')} ${current + 1}/${items.length}`
    : status === 'stopped'
      ? t('stopped-after', { n: current + 1 })
      : t('steps-done', { n: items.length });
  return (
    <div data-part="steps">
      <button
        type="button"
        className="sd-ai-chat__status"
        aria-expanded={isOpen}
        onClick={() => setWanted(!isOpen)}
      >
        {isRunning ? <Spinner /> : status === 'stopped' ? <GlyphCircleStop /> : <GlyphCircleCheck />}
        <span>{label}</span>
        {isOpen ? <GlyphChevronUp /> : <GlyphChevronDown />}
      </button>
      {isOpen && (
        <ul className="sd-ai-chat__steps">
          {items.map((item, index) => {
            const isCurrent = isRunning && index === current;
            const isDone = status === 'done' || index < current;
            return (
              <li key={index} aria-current={isCurrent ? 'step' : undefined} data-done={isDone || undefined}>
                {isCurrent ? <Spinner /> : isDone ? <GlyphCircleCheck /> : <GlyphCircle />}
                <span>{item}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
