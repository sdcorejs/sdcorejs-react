// Adapted from SDCoreJS Angular v19 at 085d4788d (components/ai-chat/src/ai-chat.component), MIT.
import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type DragEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { useMedia, phoneQuery } from '../../../core/media.js';
import { useNavigation } from '../../../core/navigation.js';
import { useOwn } from '../../../core/use-own.js';
import { useObserved } from '../../../services/use-observed.js';
import { SdButton } from '../../button/index.js';
import { glyph } from '../../icon/src/glyph.js';
import {
  GlyphArrowLeft,
  GlyphArrowRight,
  GlyphCheck,
  GlyphCloudOff,
  GlyphExternalLink,
  GlyphEye,
  GlyphFileText,
  GlyphHistory,
  GlyphInfo,
  GlyphMaximize,
  GlyphMessageSquare,
  GlyphMinus,
  GlyphPanelRightClose,
  GlyphPanelRightOpen,
  GlyphPlus,
  GlyphSparkles,
  GlyphSquarePen,
  GlyphX,
} from '../../icon/src/lucide.js';
import { SdModal } from '../../modal/index.js';
import { keyOf, type SendOptions } from './ai-chat.channel.js';
import { useChannel, useChatTexts } from './ai-chat.configuration.js';
import { otherRoute, safeAiLink } from './ai-chat.links.js';
import type {
  SdAiAuthor,
  SdAiCapability,
  SdAiChange,
  SdAiContext,
  SdAiFeedback,
  SdAiLayout,
  SdAiLimitActionEvent,
  SdAiMentionItem,
  SdAiMessage,
  SdAiNotice,
  SdAiPageActions,
  SdAiProfile,
  SdAiProposal,
  SdAiProposalEvent,
  SdAiSource,
  SdAiTier,
} from './ai-chat.model.js';
import { Composer } from './ai-chat-composer.component.js';
import { Answer, Avatar, UserMessage, type ChatFrame } from './ai-chat-message.component.js';

export interface SdAiChatHandle {
  /** The user can write again after a quota or a policy closed the text field. */
  clearLimit(): void;
  /** The page saved the drafts that came from the chat. */
  markDraftsSaved(): void;
  /** The page threw the drafts away that came from the chat. */
  markDraftsDiscarded(): void;
  /** Takes back the newest proposal in use that changed this field. The page hears it through `onUndo`. */
  undoDraftField(field: string): void;
}

export interface SdAiChatProps {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdAiChatHandle>;
  /** Who answers, what the user can do with it and what it suggests at the start. */
  profile: SdAiProfile;
  /**
   * `panel` stands beside a page and can be folded, `page` fills one, `inline` fits into a part of it. `bubble` opens
   * from a button in the corner, `command` is a dialog for a quick question.
   *
   * @defaultValue 'panel'
   */
  layout?: SdAiLayout;
  /** What the user is looking at. The first one stands below the name. */
  context?: readonly SdAiContext[];
  /** Chats with the same key show the same conversation. @defaultValue the key of the profile */
  sessionKey?: string;
  /** @defaultValue what the user picked, then the one of the profile, then `standard` */
  tier?: SdAiTier;
  onTierChange?: (tier: SdAiTier) => void;
  /** Whether the panel is folded. The browser remembers it for each key when this is left out. */
  collapsed?: boolean;
  /** The user folded or unfolded it. */
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Whether the bubble or the dialog is open. The chat keeps it itself when this is left out. */
  open?: boolean;
  /** It wants to open or close. Store the value and pass it back as `open`. */
  onOpenChange?: (open: boolean) => void;
  /** A line above the conversation. `offline` and `lockInput` also close the text field. */
  notice?: SdAiNotice | null;
  placeholder?: string;
  /** Shows the messages of everybody else on the other side, with their name. */
  currentUser?: SdAiAuthor | null;
  /** Lets the chat compare a proposal with the page, and save the page. */
  pageActions?: SdAiPageActions;
  /** Own parts of an answer by the name of their block. The profile needs a capability of that name as well. */
  blocks?: Readonly<Record<string, (data: unknown) => ReactNode>>;
  /** Stands below the text field in place of the level of the AI. */
  composerTools?: ReactNode;
  /** Own buttons below an answer. */
  renderMessageActions?: (message: SdAiMessage) => ReactNode;
  /** A source without an address was pressed. */
  onSourceClick?: (event: { messageId: string; source: SdAiSource }) => void;
  /** Show this field on the page. */
  onReveal?: (event: { messageId: string; proposalId: string; key: string }) => void;
  /** Ask for more. Call `complete` with whether it worked. */
  onLimitAction?: (event: SdAiLimitActionEvent) => void;
  /** Put the changes on the page as a draft. Call `complete` with whether it worked. */
  onApply?: (event: SdAiProposalEvent) => void;
  /** Take the changes back. Call `complete` with whether it worked. */
  onUndo?: (event: SdAiProposalEvent) => void;
  onFeedback?: (feedback: SdAiFeedback) => void;
  /** Go on with the conversation in a larger place. */
  onExpand?: (event: { sessionId: string; from: SdAiLayout }) => void;
  /** The button of the notice was pressed. */
  onRetryConnect?: () => void;
}

const NONE: readonly never[] = [];
const NO_BLOCKS = {};
const NOTICE_ICONS = { offline: GlyphCloudOff, readonly: GlyphEye, info: GlyphInfo };
const TOAST_MS = 1600;
/** So near to its end the conversation follows the answer. */
const NEAR_END = 80;
const narrowQuery = '(max-width: 1199px)';

/** A conversation with an assistant. Connect it with `SdAiChatProvider`. */
export function SdAiChat({
  ref,
  profile,
  layout = 'panel',
  context = NONE,
  sessionKey = profile.key,
  tier,
  onTierChange,
  collapsed,
  onCollapsedChange,
  open,
  onOpenChange,
  notice: givenNotice,
  placeholder,
  currentUser,
  pageActions,
  blocks = NO_BLOCKS,
  composerTools,
  renderMessageActions,
  onSourceClick,
  onReveal,
  onLimitAction,
  onApply,
  onUndo,
  onFeedback,
  onExpand,
  onRetryConnect,
}: SdAiChatProps) {
  const id = useId();
  const t = useChatTexts();
  const { channel, disclaimer } = useChannel(sessionKey);
  const { adapter, config } = channel;
  const state = useObserved(channel.state);
  const { url } = useNavigation();
  const isPhone = useMedia(layout === 'page' && phoneQuery);
  const { sessionId, messages, running, loading, details } = state;
  /** The conversation on screen. What belongs to it is gone with the next one. */
  const scope = channel.key + '/' + sessionId;

  const [isOpen, setOpen] = useOwn(open, false);
  const [isFolded, fold] = useFolded(layout === 'panel', sessionKey, collapsed);
  const [hasTeaser, setTeaser] = useState(true);
  const [historyOf, setHistoryOf] = useState<string>();
  const [mentions, setMentions] = useState<{ of: string; items: readonly SdAiMentionItem[] }>();
  const [conflict, setConflict] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string }>();
  const [photo, setPhoto] = useState<{ name: string; url: string }>();
  const [isDragging, setDragging] = useState(false);

  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  /** The conversation follows the answer until the user scrolls up. */
  const isFollowing = useRef(true);
  /** Where the focus was before the panel was unfolded with the keyboard. */
  const outside = useRef<HTMLElement>(null);

  const isFloating = layout === 'command' || layout === 'bubble';
  const isHistory = historyOf === scope;
  const mentioned = mentions?.of === scope ? mentions.items : NONE;
  const currentTier = tier ?? state.tier ?? profile.tier ?? 'standard';
  const notice: SdAiNotice | null =
    givenNotice ?? (adapter ? null : { kind: 'offline', text: t('offline'), actionLabel: t('retry') });
  const isLocked = notice?.kind === 'offline' || !!notice?.lockInput;
  const isReadonly = notice?.kind === 'readonly';
  const can = (capability: SdAiCapability) => profile.capabilities.includes(capability);
  const flash = (text: string) => setToast({ text });

  useLayoutEffect(() => {
    channel.speak(t);
  }, [channel, t]);
  useEffect(() => {
    if (layout === 'page') channel.refreshSessions();
  }, [channel, sessionId, layout]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);
  useLayoutEffect(() => {
    isFollowing.current = true;
  }, [scope]);
  useLayoutEffect(() => {
    if (isFollowing.current) scrollToEnd(scroller.current);
  }, [scope, messages, details]);
  // A dialog takes the focus and gives it back itself.
  useEffect(() => {
    if (layout !== 'bubble' || !isOpen) return;
    const before = document.activeElement;
    field.current?.focus();
    return () => {
      // Somebody who went on elsewhere stays there.
      if (document.activeElement === document.body && before instanceof HTMLElement) before.focus();
    };
  }, [layout, isOpen]);

  const inline: SendOptions = {
    profile,
    context,
    tier: currentTier,
    notice,
    author: currentUser,
    replace: layout === 'command',
  };
  const follow = () => {
    isFollowing.current = true;
    scrollToEnd(scroller.current);
  };
  const focusField = () => requestAnimationFrame(() => field.current?.focus());

  function send(text?: string) {
    const { limit } = details;
    if (limit) return flash(t(limit.code === 'policy' ? 'policy-lock' : 'quota-lock'));
    if (channel.uploading) return flash(t('wait-upload'));
    if (!channel.send({ ...inline, context: [...context, ...mentioned], text })) return;
    setMentions(undefined);
    follow();
  }

  function setVisible(next: boolean) {
    setOpen(next);
    if (next) setTeaser(false);
    else setPhoto(undefined);
    if (next !== isOpen) onOpenChange?.(next);
  }

  function toggleFold() {
    const next = !isFolded;
    const active = document.activeElement;
    const isInside = root.current?.contains(active);
    fold(next);
    onCollapsedChange?.(next);
    if (!next) {
      if (!isInside && active instanceof HTMLElement) outside.current = active;
      focusField();
    } else if (isInside) requestAnimationFrame(() => root.current?.querySelector('button')?.focus());
  }

  function expand() {
    onExpand?.({ sessionId, from: layout });
    if (isFloating) setVisible(false);
  }

  function showHistory(isShown: boolean) {
    setHistoryOf(isShown ? scope : undefined);
    if (isShown) channel.refreshSessions();
    else focusField();
  }

  function goTo(session?: string) {
    if (session) channel.openSession(session);
    else channel.newSession();
    showHistory(false);
  }

  function addFiles(files: FileList) {
    if (isLocked) return;
    for (const file of Array.from(files)) {
      if (!can(file.type.startsWith('image/') ? 'attach-image' : 'attach-file')) continue;
      if (channel.addAttachment(file) === 'limit') flash(t('image-limit', { n: config.maxImages }));
    }
  }

  const drag = (isOver: boolean) => (event: DragEvent) => {
    const { types, files } = event.dataTransfer;
    if ((!can('attach-file') && !can('attach-image')) || !types.includes('Files')) return;
    event.preventDefault();
    setDragging(isOver);
    if (event.type === 'drop') addFiles(files);
  };

  // Proposals.

  function change(
    action: 'apply' | 'undo',
    { id: messageId }: SdAiMessage,
    proposal: SdAiProposal,
    changes: readonly SdAiChange[],
    force = false,
  ) {
    const isAnswered = channel.changeProposal(
      messageId,
      proposal,
      action,
      changes,
      (complete) => {
        const event = { messageId, proposalId: proposal.id, changes, force, complete };
        (action === 'apply' ? onApply : onUndo)?.(event);
      },
      () => flash(t('undone')),
    );
    if (!isAnswered && action === 'apply')
      console.warn('[SdAiChat] onApply has to call event.complete() to confirm that the page has the draft.');
  }

  function apply(message: SdAiMessage, proposal: SdAiProposal, force: boolean) {
    const { targetRoute } = proposal;
    if (message.status !== 'done' || isLocked || isReadonly) return;
    if (targetRoute && (!safeAiLink(targetRoute) || otherRoute(targetRoute, url))) return;
    const changes = channel.selectedChanges(message.id, proposal);
    if (!changes.length) return;
    const isOutdated = ({ key, from }: SdAiChange) => pageActions?.currentValue?.(key) !== from;
    if (!force && pageActions?.currentValue && changes.some(isOutdated)) {
      setConflict(keyOf(message.id, proposal.id));
      return;
    }
    setConflict(null);
    change('apply', message, proposal, changes, force);
  }

  function undo(message: SdAiMessage, proposal: SdAiProposal) {
    if (isReadonly) return;
    const applied = details.applied.get(keyOf(message.id, proposal.id));
    change('undo', message, proposal, applied ?? channel.selectedChanges(message.id, proposal));
  }

  async function save() {
    // The page tells the user about its own problems.
    const isSaved = await Promise.resolve(pageActions?.save?.()).catch(() => false);
    if (isSaved && channel.state.value.sessionId === sessionId) channel.setDrafts('saved');
  }

  useImperativeHandle(ref, () => ({
    clearLimit: () => channel.clearLimit(),
    markDraftsSaved: () => channel.setDrafts('saved'),
    markDraftsDiscarded: () => channel.setDrafts('discarded'),
    undoDraftField(name) {
      for (const message of [...messages].reverse())
        for (const part of message.parts) {
          if (part.type !== 'proposal' || channel.proposalState(message.id, part.id) !== 'used') continue;
          const applied = details.applied.get(keyOf(message.id, part.id)) ?? part.changes;
          if (applied.some(({ key }) => key === name)) return undo(message, part);
        }
    },
  }));

  // Keys for the whole page.
  useShortcuts((event) => {
    if (event.key === 'Escape') {
      if (layout === 'bubble' && isOpen) {
        event.preventDefault();
        setVisible(false);
      } else if (layout === 'panel' && !isFolded && root.current?.contains(document.activeElement)) {
        if (outside.current?.isConnected) outside.current.focus();
        else (document.activeElement as HTMLElement).blur();
      }
    } else if (layout === 'command' && matches(event, config.shortcuts.command)) {
      event.preventDefault();
      setVisible(!isOpen);
    } else if (matches(event, config.shortcuts.panel)) {
      if (layout === 'command' && isOpen) {
        event.preventDefault();
        expand();
      } else if (layout === 'panel') {
        event.preventDefault();
        toggleFold();
      }
    }
  });

  const frame: ChatFrame = {
    channel,
    state,
    t,
    can,
    disabled: isLocked,
    readonly: isReadonly,
    options: inline,
    blocks,
    proposals: {
      apply,
      undo,
      reveal: (messageId, proposalId, key) => onReveal?.({ messageId, proposalId, key }),
      save: pageActions?.save && (() => void save()),
    },
    conflict,
    setConflict,
    copy: (text) =>
      void Promise.resolve()
        .then(() => navigator.clipboard.writeText(text))
        .then(
          () => flash(t('copied')),
          () => flash(t('copy-error')),
        ),
    showImage: (name, url) => setPhoto({ name, url }),
    onAnswered: follow,
    onFeedback(feedback) {
      channel.setFeedback(feedback);
      onFeedback?.(feedback);
      if (feedback.value) flash(t('thanks'));
    },
    onSourceClick: (messageId, source) => onSourceClick?.({ messageId, source }),
    onLimitAction(messageId, { action }) {
      if (!action) return;
      channel.requestLimitAction(messageId, action.id, (complete) =>
        onLimitAction?.({ messageId, actionId: action.id, complete }),
      );
    },
  };

  const last = channel.lastAnswer;
  const followups =
    running || last?.status !== 'done'
      ? []
      : last.followups?.length
        ? last.followups
        : profile.suggestions.slice(0, 2).map(({ label }) => label);
  const proposals = messages.flatMap(({ id, parts }) =>
    parts.flatMap((part) => (part.type === 'proposal' ? channel.proposalState(id, part.id) : [])),
  );
  const isDone = !running && proposals.length > 0 && proposals.every((proposal) => proposal === 'saved');
  const areSuggestionsLocked = isLocked || !!details.limit;
  const extra = Math.max(0, context.length - 1) + mentioned.length;
  const panelKeys = keysText(config.shortcuts.panel);
  const { name, avatar } = profile;
  const face = <Avatar name={name} src={avatar} />;
  const NoticeIcon = NOTICE_ICONS[notice?.kind ?? 'info'];
  const suggestion = (label: string, icon?: string) => (
    <button
      type="button"
      className="sd-ai-chat__chip"
      disabled={areSuggestionsLocked}
      onClick={() => send(label)}
    >
      {glyph(icon)}
      <span>{label}</span>
    </button>
  );

  const sessions = (
    <Sessions
      items={state.sessions.filter(({ closed }) => layout === 'page' || !closed)}
      current={sessionId}
      emptyText={t('no-history')}
      currentText={t('current-session')}
      onOpen={goTo}
    />
  );

  const composer = (
    <Composer
      // Another conversation starts without an open list.
      key={scope}
      frame={frame}
      isCommand={layout === 'command'}
      field={field}
      placeholder={
        isLocked
          ? t('offline-placeholder')
          : (placeholder?.replace('{name}', name) ??
            t(layout === 'command' ? 'command-placeholder' : 'placeholder', { name }))
      }
      tier={currentTier}
      onTier={(next) => {
        channel.setTier(next);
        onTierChange?.(next);
      }}
      tools={composerTools}
      disclaimer={disclaimer ?? t('disclaimer')}
      onSend={() => send()}
      onFiles={addFiles}
      onMention={(item) => {
        const isKnown = mentioned.some(({ id, kind }) => id === item.id && kind === item.kind);
        if (!isKnown) setMentions({ of: scope, items: [...mentioned, item] });
      }}
      onClose={() => setVisible(false)}
    />
  );

  const header = isHistory ? (
    <>
      <SdButton
        size="sm"
        type="text"
        prefixIcon={<GlyphArrowLeft />}
        tooltip={t('back')}
        onClick={() => showHistory(false)}
      />
      <strong>{t('history')}</strong>
    </>
  ) : (
    <>
      {face}
      <div className="sd-ai-chat__identity">
        <strong>{name}</strong>
        {context[0] && (
          <div className="sd-ai-chat__context">
            {context[0].icon ? glyph(context[0].icon) : <GlyphFileText />}
            <span>
              {t('context', { label: context[0].label })}
              {extra > 0 && ` · +${extra}`}
            </span>
          </div>
        )}
      </div>
      <div className="sd-ai-chat__header-actions">
        {(layout !== 'page' ? layout !== 'inline' : isPhone) && (
          <SdButton
            size="sm"
            type="text"
            prefixIcon={<GlyphHistory />}
            tooltip={t('history')}
            onClick={() => showHistory(true)}
          />
        )}
        {(layout !== 'page' || isPhone) && (
          <SdButton
            size="sm"
            type="text"
            prefixIcon={<GlyphSquarePen />}
            tooltip={t('new')}
            onClick={() => goTo()}
          />
        )}
        {layout === 'panel' && (
          <SdButton
            size="sm"
            type="text"
            prefixIcon={<GlyphPanelRightClose />}
            tooltip={t('collapse', { keys: panelKeys })}
            onClick={toggleFold}
          />
        )}
        {(layout === 'inline' || layout === 'bubble') && (
          <SdButton
            size="sm"
            type="text"
            prefixIcon={layout === 'inline' ? <GlyphExternalLink /> : <GlyphMaximize />}
            tooltip={t(layout === 'inline' ? 'open-frame' : 'open-page')}
            onClick={expand}
          />
        )}
        {layout === 'bubble' && (
          <SdButton
            size="sm"
            type="text"
            prefixIcon={<GlyphMinus />}
            tooltip={t('minimize')}
            onClick={() => setVisible(false)}
          />
        )}
      </div>
    </>
  );

  const chat = (
    <section
      className="sd-ai-chat__frame"
      id={id + 'chat'}
      data-layout={layout}
      data-dragging={isDragging || undefined}
      // The dialog around the command has the role and the name.
      role={{ panel: 'complementary', bubble: 'dialog', command: undefined }[layout as string] ?? undefined}
      aria-label={layout === 'command' ? undefined : name}
      onDragOver={drag(true)}
      onDragLeave={drag(false)}
      onDrop={drag(false)}
    >
      {layout === 'page' && !isPhone && (
        <div className="sd-ai-chat__sidebar">
          <div className="sd-ai-chat__sidebar-title">
            {face} <strong>{name}</strong>
          </div>
          <SdButton
            size="sm"
            type="light"
            color="primary"
            prefixIcon={<GlyphPlus />}
            title={t('new')}
            onClick={() => goTo()}
          />
          <div className="sd-ai-chat__sidebar-heading" id={id + 'history'}>
            {t('history')}
          </div>
          {sessions}
        </div>
      )}
      <div className="sd-ai-chat__main">
        {layout === 'command' ? composer : <div className="sd-ai-chat__header">{header}</div>}
        {notice && (
          <div className="sd-ai-chat__notice" role={notice.kind === 'offline' ? 'alert' : 'status'}>
            <NoticeIcon />
            <span>{notice.text}</span>
            {notice.actionLabel && (
              <SdButton
                size="sm"
                type="fill"
                color="primary"
                title={notice.actionLabel}
                onClick={() => onRetryConnect?.()}
              />
            )}
          </div>
        )}
        {isHistory ? (
          <div className="sd-ai-chat__history">{sessions}</div>
        ) : (
          <>
            <div
              className="sd-ai-chat__scroller"
              ref={scroller}
              // The keyboard can scroll it, also when nothing in it takes the focus.
              tabIndex={messages.length ? 0 : undefined}
              onScroll={({ currentTarget: { scrollHeight, scrollTop, clientHeight } }) => {
                isFollowing.current = scrollHeight - scrollTop - clientHeight < NEAR_END;
              }}
            >
              <div
                className="sd-ai-chat__stream"
                role="log"
                aria-live="polite"
                aria-label={t('session')}
                aria-busy={running || loading}
              >
                {!messages.length && !loading && layout !== 'command' && (
                  <div className="sd-ai-chat__answer" data-welcome="">
                    {face}
                    <div className="sd-ai-chat__bubble">
                      {t('welcome', { name })} {profile.intro}
                    </div>
                  </div>
                )}
                {!messages.length && !loading && profile.suggestions.length > 0 && (
                  <div className="sd-ai-chat__suggestions">
                    <div>{t(layout === 'command' ? 'suggestions-command' : 'suggestions')}</div>
                    <ul>
                      {profile.suggestions.map(({ label, icon }) => (
                        <li key={label}>{suggestion(label, icon)}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {messages.map((message) => {
                  const { author } = message;
                  if (message.role === 'user') {
                    const isPeer = author && currentUser && author.id !== currentUser.id;
                    const peer = isPeer ? author : undefined;
                    return <UserMessage key={message.id} message={message} author={peer} frame={frame} />;
                  }
                  return (
                    <Answer
                      key={message.id}
                      message={message}
                      name={name}
                      avatar={avatar}
                      frame={frame}
                      actions={renderMessageActions}
                    />
                  );
                })}
                {isDone && (
                  <div className="sd-ai-chat__warning">
                    <span>{t('session-done')}</span>
                    <SdButton
                      size="sm"
                      type="outline"
                      title={t('close-session')}
                      onClick={() => {
                        channel.closeSession();
                        goTo();
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
            {layout === 'command' ? (
              <div className="sd-ai-chat__footer">
                <span>
                  <kbd>Enter</kbd> {t('send')}
                </span>
                <span>
                  <kbd>{panelKeys}</kbd> {t('open-chat')}
                </span>
                <SdButton
                  size="sm"
                  type="text"
                  color="primary"
                  suffixIcon={<GlyphArrowRight />}
                  title={t('continue')}
                  onClick={expand}
                />
              </div>
            ) : (
              <>
                {followups.length > 0 && (
                  <ul className="sd-ai-chat__followups">
                    {followups.map((label, index) => (
                      <li key={index}>{suggestion(label)}</li>
                    ))}
                  </ul>
                )}
                {composer}
              </>
            )}
          </>
        )}
        <div className="sd-ai-chat__toast" role="status">
          {toast && (
            <span>
              <GlyphCheck /> {toast.text}
            </span>
          )}
        </div>
        {photo && <Photo {...photo} closeLabel={t('close')} onClose={() => setPhoto(undefined)} />}
      </div>
    </section>
  );

  return (
    <div ref={root} className="sd-ai-chat" data-layout={layout} data-collapsed={isFolded || undefined}>
      {isFolded ? (
        <button
          type="button"
          className="sd-ai-chat__rail"
          aria-expanded={false}
          aria-label={[
            name,
            t('open-panel', { keys: panelKeys }),
            ...(running ? [t('running')] : messages.length ? [t('updated')] : []),
          ].join('. ')}
          onClick={toggleFold}
        >
          {face}
          {(running || messages.length > 0) && <span className="sd-ai-chat__dot" />}
          <span className="sd-ai-chat__rail-name">{name}</span>
          <GlyphPanelRightOpen />
        </button>
      ) : (
        !isFloating && chat
      )}
      {layout === 'bubble' && isOpen && chat}
      {layout === 'bubble' && (
        <div className="sd-ai-chat__launch">
          {!isOpen && hasTeaser && profile.teaser && (
            <div className="sd-ai-chat__teaser">
              <button type="button" onClick={() => setVisible(true)}>
                {profile.teaser}
              </button>
              <SdButton
                size="sm"
                type="text"
                prefixIcon={<GlyphX />}
                tooltip={t('close')}
                onClick={() => setTeaser(false)}
              />
            </div>
          )}
          <SdButton
            size="lg"
            type="fill"
            color="primary"
            prefixIcon={isOpen ? <GlyphX /> : <GlyphSparkles />}
            tooltip={isOpen ? t('minimize') : name}
            indicator={running}
            indicatorLabel={t('running')}
            onClick={() => setVisible(!isOpen)}
          />
        </div>
      )}
      {layout === 'command' && (
        <SdModal
          open={isOpen}
          onOpenChange={setVisible}
          ariaLabel={name}
          hideClose
          enableBackdropClose
          width="640px"
          modalClass="sd-ai-chat-dialog"
          initialFocusRef={field}
        >
          {chat}
        </SdModal>
      )}
    </div>
  );
}

function Sessions({
  items,
  current,
  emptyText,
  currentText,
  onOpen,
}: {
  items: readonly { id: string; label: string }[];
  current: string;
  emptyText: string;
  currentText: string;
  onOpen: (id: string) => void;
}) {
  if (!items.length) return <div className="sd-ai-chat__empty">{emptyText}</div>;
  return items.map(({ id, label }) => (
    <button
      key={id}
      type="button"
      className="sd-ai-chat__session"
      aria-current={id === current || undefined}
      onClick={() => onOpen(id)}
    >
      <GlyphMessageSquare />
      <span>{label}</span> {id === current && <small>{currentText}</small>}
    </button>
  ));
}

/** An image over the whole chat. */
function Photo({
  name,
  url,
  closeLabel,
  onClose,
}: {
  name: string;
  url: string;
  closeLabel: string;
  onClose: () => void;
}) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement;
    layer.current?.focus();
    return () => {
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);
  return (
    <div
      ref={layer}
      className="sd-ai-chat__photo"
      role="dialog"
      aria-modal="true"
      aria-label={name}
      tabIndex={-1}
      onKeyDown={(event) => {
        // Escape belongs to the image and not to the chat, and there is nothing else to go to than the button.
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose();
        } else if (event.key === 'Tab') {
          event.preventDefault();
          layer.current?.querySelector('button')?.focus();
        }
        event.stopPropagation();
      }}
      onClick={({ target, currentTarget }) => {
        if (target === currentTarget) onClose();
      }}
    >
      <SdButton size="sm" type="fill" prefixIcon={<GlyphX />} tooltip={closeLabel} onClick={onClose} />
      <img src={url} alt={name} />
    </div>
  );
}

function scrollToEnd(scroller: HTMLElement | null) {
  if (scroller) scroller.scrollTop = scroller.scrollHeight;
}

/** `mod+j` as it stands on the keys: `Ctrl J`. */
const keysText = (shortcut: string): string =>
  shortcut
    .split('+')
    .map((key) => (key === 'mod' ? 'Ctrl' : key.slice(0, 1).toUpperCase() + key.slice(1)))
    .join(' ');

function matches({ key, ctrlKey, metaKey, shiftKey, altKey }: KeyboardEvent, shortcut: string): boolean {
  const keys = shortcut.toLowerCase().split('+');
  return (
    key.toLowerCase() === keys.at(-1) &&
    (!keys.includes('mod') || ctrlKey || metaKey) &&
    (!keys.includes('shift') || shiftKey) &&
    (!keys.includes('alt') || altKey)
  );
}

/** Hears the keys of the whole page that nothing on it used. */
function useShortcuts(listener: (event: KeyboardEvent) => void) {
  const latest = useRef(listener);
  useLayoutEffect(() => {
    latest.current = listener;
  });
  useEffect(() => {
    const hear = (event: KeyboardEvent) => {
      if (!event.defaultPrevented && !event.isComposing) latest.current(event);
    };
    document.addEventListener('keydown', hear);
    return () => document.removeEventListener('keydown', hear);
  }, []);
}

const never = () => () => undefined;

/** Whether the panel is folded: as the parent says, as the user left it, or when there is not much room. */
function useFolded(isPanel: boolean, key: string, given?: boolean) {
  const [own, setOwn] = useState<{ key: string; isFolded: boolean }>();
  const name = 'sd.aiChat.' + key;
  const stored = useSyncExternalStore(
    never,
    () => readStored(name),
    () => null,
  );
  const isNarrow = useMedia(isPanel && narrowQuery);
  const set = useCallback(
    (isFolded: boolean) => {
      setOwn({ key, isFolded });
      try {
        localStorage.setItem(name, String(isFolded));
      } catch {
        // The browser forgets it with the page.
      }
    },
    [key, name],
  );
  const kept = own?.key === key ? own.isFolded : stored === null ? isNarrow : stored;
  return [isPanel && (given ?? kept), set] as const;
}

function readStored(name: string): boolean | null {
  try {
    const value = localStorage.getItem(name);
    return value === 'true' ? true : value === 'false' ? false : null;
  } catch {
    return null;
  }
}
