// Adapted from SDCoreJS Angular v19 at 085d4788d (components/ai-chat/src/ai-chat.component), MIT.
import { Fragment, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { SdTooltip } from '../../../directives/index.js';
import { SdButton, SdButtonItem } from '../../button/index.js';
import { glyph } from '../../icon/src/glyph.js';
import {
  GlyphAtSign,
  GlyphBrain,
  GlyphCheck,
  GlyphCircleAlert,
  GlyphCpu,
  GlyphFileText,
  GlyphImage,
  GlyphPaperclip,
  GlyphPin,
  GlyphSend,
  GlyphSparkles,
  GlyphSquare,
  GlyphX,
  GlyphZap,
} from '../../icon/src/lucide.js';
import type { AttachmentDraft } from './ai-chat.channel.js';
import { safeAiLink } from './ai-chat.links.js';
import type { SdAiMentionItem, SdAiTier } from './ai-chat.model.js';
import { listenOnce } from './ai-chat.stream.js';
import { sizeText, Spinner, Thumbnail, type ChatFrame } from './ai-chat-message.component.js';

const TIERS = [
  { key: 'fast', Icon: GlyphZap },
  { key: 'standard', Icon: GlyphCpu },
  { key: 'strong', Icon: GlyphBrain },
] as const;
const IMAGES = 'image/png,image/jpeg,image/gif,image/webp';
/** Long enough that a word is looked up once and not letter by letter. */
const WAIT_MS = 180;
/** The height of about six lines, for browsers without `field-sizing`. */
const MAX_HEIGHT = 120;

interface ComposerProps {
  frame: ChatFrame;
  /** The text field at the top of a dialog, without buttons below it. */
  isCommand: boolean;
  /** The text field. */
  field: RefObject<HTMLTextAreaElement | null>;
  placeholder: string;
  tier: SdAiTier;
  onTier: (tier: SdAiTier) => void;
  tools: ReactNode;
  disclaimer: string;
  onSend: () => void;
  onFiles: (files: FileList) => void;
  onMention: (item: SdAiMentionItem) => void;
  /** Closes the dialog. */
  onClose: () => void;
}

/** The "@…" that is being typed and what was found for it. */
interface Search {
  readonly query: string;
  readonly start: number;
  readonly end: number;
  readonly status: 'loading' | 'ready' | 'error';
  readonly items: readonly SdAiMentionItem[];
}

/** Where the user writes, with files, pinned objects, the level of the AI and the list behind "@". */
export function Composer({
  frame,
  isCommand,
  field,
  placeholder,
  tier,
  onTier,
  tools,
  disclaimer,
  onSend,
  onFiles,
  onMention,
  onClose,
}: ComposerProps) {
  const { channel, state, t, can, disabled, options, showImage } = frame;
  const { adapter, config } = channel;
  const { draft, attachments, running, details } = state;
  const id = useId();
  const picker = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState<Search | null>(null);
  const [active, setActive] = useState(-1);
  /** What the backend said about pinned objects. */
  const [rules, setRules] = useState<{ pinned: number; limit?: number }>({ pinned: 0 });
  const stopSearch = useRef<() => void>(undefined);
  /** An "@" before this place was already chosen. */
  const floor = useRef(0);
  useEffect(() => () => stopSearch.current?.(), []);

  const { pins, limit } = details;
  const pinLimit = Math.min(config.maxPins, rules.limit ?? config.maxPins);
  const pinCount = rules.pinned + pins.length;
  const reasonAgainst = (item: SdAiMentionItem): string => {
    if (item.disabled || !item.pin) return item.disabled ?? '';
    if (pins.some(({ kind, id }) => kind === item.kind && id === item.id)) return t('pinned');
    return pinCount >= pinLimit ? t('pin-limit', { n: pinLimit }) : '';
  };

  const closeSearch = () => {
    stopSearch.current?.();
    setSearch(null);
  };

  /** Looks for an "@…" before the caret. */
  function look(area: HTMLTextAreaElement) {
    if (!can('mention') || !adapter) return;
    const end = area.selectionStart;
    if (end <= floor.current) floor.current = 0;
    const query = /(?:^|\s)@([^@\n]{0,40})$/u.exec(area.value.slice(floor.current, end))?.[1];
    closeSearch();
    if (query === undefined) return;
    const place = { query, start: end - query.length - 1, end };
    setSearch({ ...place, status: 'loading', items: [] });
    setActive(-1);
    const timer = setTimeout(() => {
      stopSearch.current = listenOnce(
        (signal) => adapter.mention(query, options.context, signal),
        (answer = []) => {
          const { items, limit, pinned = 0 } = 'items' in answer ? answer : { items: answer };
          setRules({ limit, pinned });
          setSearch({ ...place, status: 'ready', items });
          const isFull = pinned + pins.length >= Math.min(config.maxPins, limit ?? config.maxPins);
          const isKnown = (item: SdAiMentionItem) =>
            pins.some((pin) => pin.kind === item.kind && pin.id === item.id);
          setActive(items.findIndex((item) => !item.disabled && !(item.pin && (isFull || isKnown(item)))));
        },
        () => setSearch({ ...place, status: 'error', items: [] }),
      );
    }, WAIT_MS);
    stopSearch.current = () => clearTimeout(timer);
  }

  function write(area: HTMLTextAreaElement) {
    channel.setDraft(area.value);
    fit(area);
  }

  function choose(item: SdAiMentionItem) {
    const area = field.current;
    if (!area || !search || reasonAgainst(item)) return;
    put(area, item.pin ? '' : `@${item.label} `, search.start, search.end);
    write(area);
    floor.current = area.selectionStart;
    if (item.pin) {
      const { id, kind, label, icon, version } = item;
      channel.pin({ id, kind, label, icon, version });
    } else onMention(item);
    closeSearch();
    area.focus();
  }

  /** Types an "@" for the user. */
  function startMention() {
    const area = field.current;
    if (!area) return;
    if (search) return closeSearch();
    const { selectionStart: start, selectionEnd: end, value } = area;
    put(area, start > 0 && !/\s/u.test(value[start - 1] ?? '') ? ' @' : '@', start, end);
    write(area);
    area.focus();
    look(area);
  }

  function send() {
    onSend();
    floor.current = 0;
    closeSearch();
  }

  function pickFiles(isImage: boolean) {
    const input = picker.current;
    if (!input) return;
    const others = config.accept.split(',').filter((entry) => !/\.(png|jpe?g|gif|webp)$/iu.test(entry));
    input.accept = isImage ? IMAGES : others.join(',');
    input.click();
  }

  const items = search?.items ?? [];
  const isListed = search?.status === 'ready' && items.length > 0;
  const tierLabel = t(`tier-${tier}`);
  const TierIcon = TIERS.find(({ key }) => key === tier)?.Icon ?? GlyphCpu;
  const canAttach = can('attach-file') || can('attach-image');
  const sendHint = limit
    ? t(limit.code === 'quota' ? 'locked' : 'policy-lock')
    : channel.uploading
      ? t('wait-upload-short')
      : undefined;
  const stopButton = (
    <SdButton
      size="sm"
      type="outline"
      prefixIcon={<GlyphSquare />}
      title={t('stop')}
      onClick={() => channel.stop()}
    />
  );

  return (
    <div className="sd-ai-chat__compose">
      <div className="sd-ai-chat__box">
        {pins.length > 0 && (
          <div className="sd-ai-chat__pins">
            {pins.map((pin) => (
              <span key={pin.kind + ':' + pin.id} className="sd-ai-chat__pin">
                {pin.icon ? glyph(pin.icon) : <GlyphPin />}
                <span>{pin.label}</span> <small>{pin.version}</small>
                <button
                  type="button"
                  aria-label={t('unpin') + ' ' + pin.label}
                  onClick={() => channel.unpin(pin)}
                >
                  <GlyphX />
                </button>
              </span>
            ))}
          </div>
        )}
        {!isCommand && attachments.length > 0 && (
          <div className="sd-ai-chat__drafts">
            {attachments.map((item) => (
              <Draft
                key={item.id}
                draft={item}
                frame={frame}
                onOpen={(url) => showImage(item.file.name, url)}
              />
            ))}
          </div>
        )}
        <div className="sd-ai-chat__input">
          {isCommand && <GlyphSparkles />}
          <textarea
            ref={field}
            rows={isCommand ? 1 : 2}
            value={draft}
            placeholder={placeholder}
            aria-label={placeholder}
            aria-autocomplete={can('mention') ? 'list' : undefined}
            aria-controls={isListed ? id + 'list' : undefined}
            aria-activedescendant={isListed && active >= 0 ? id + active : undefined}
            disabled={disabled}
            maxLength={config.maxChars}
            onChange={({ target, nativeEvent }) => {
              write(target);
              if (!(nativeEvent as InputEvent).isComposing) look(target);
            }}
            onCompositionEnd={({ currentTarget }) => look(currentTarget)}
            onPaste={({ clipboardData }) => {
              if (clipboardData.files.length) onFiles(clipboardData.files);
            }}
            onBlur={closeSearch}
            onKeyDown={(event) => {
              const { key, nativeEvent } = event;
              // The keys belong to the input method while a word is being composed.
              if (nativeEvent.isComposing || nativeEvent.keyCode === 229) return;
              if (search && key === 'Escape') {
                event.preventDefault();
                closeSearch();
              } else if (isListed && (key === 'ArrowDown' || key === 'ArrowUp')) {
                event.preventDefault();
                const free = items.flatMap((item, index) => (reasonAgainst(item) ? [] : index));
                const step = key === 'ArrowDown' ? 1 : -1;
                const next = free[(free.indexOf(active) + step + free.length) % free.length] ?? -1;
                setActive(next);
                reveal(document.getElementById(id + next));
              } else if (key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                const item = items[active];
                if (!search) send();
                else if (search.status === 'error') look(event.currentTarget);
                else if (item) choose(item);
              }
            }}
          />
          {isCommand && (
            <>
              {running ? stopButton : (tools ?? <small>{tierLabel}</small>)}
              <SdButton size="sm" type="text" title="Esc" tooltip={t('close')} onClick={onClose} />
            </>
          )}
        </div>
        {!isCommand && (
          <div className="sd-ai-chat__tools">
            {canAttach && (
              <SdButton
                size="sm"
                type="text"
                prefixIcon={<GlyphPaperclip />}
                tooltip={t('attach')}
                disabled={disabled}
              >
                {can('attach-file') && (
                  <SdButtonItem prefixIcon={<GlyphPaperclip />} onClick={() => pickFiles(false)}>
                    <Entry label={t('file')} hint={t('file-description', { n: config.maxFileMB })} />
                  </SdButtonItem>
                )}
                {can('attach-image') && (
                  <SdButtonItem prefixIcon={<GlyphImage />} onClick={() => pickFiles(true)}>
                    <Entry label={t('image')} hint={t('image-description')} />
                  </SdButtonItem>
                )}
              </SdButton>
            )}
            {can('mention') && (
              // The text field keeps the focus, and with it the list.
              <span onMouseDown={(event) => event.preventDefault()}>
                <SdButton
                  size="sm"
                  type="text"
                  prefixIcon={<GlyphAtSign />}
                  tooltip={t('mention')}
                  disabled={disabled}
                  onClick={startMention}
                />
              </span>
            )}
            {tools ??
              (can('choose-tier') ? (
                <SdButton
                  size="sm"
                  type="text"
                  prefixIcon={<TierIcon />}
                  tooltip={t('tier') + ': ' + tierLabel}
                >
                  {TIERS.map(({ key, Icon }) => (
                    <SdButtonItem
                      key={key}
                      prefixIcon={<Icon />}
                      suffixIcon={key === tier ? <GlyphCheck /> : undefined}
                      onClick={() => onTier(key)}
                    >
                      <Entry label={t(`tier-${key}`)} hint={t(`tier-description-${key}`)} />
                    </SdButtonItem>
                  ))}
                </SdButton>
              ) : (
                <SdTooltip content={t('tier') + ': ' + tierLabel}>
                  <span className="sd-ai-chat__tier" role="img" aria-label={t('tier') + ': ' + tierLabel}>
                    <TierIcon />
                  </span>
                </SdTooltip>
              ))}
            <span className="sd-ai-chat__space" />
            {draft.length > config.counterFrom && (
              <span className="sd-ai-chat__counter" data-full={draft.length >= config.maxChars || undefined}>
                {draft.length} / {config.maxChars}
              </span>
            )}
            {running ? (
              stopButton
            ) : (
              <SdButton
                size="sm"
                type="fill"
                color="primary"
                prefixIcon={<GlyphSend />}
                title={t('send')}
                tooltip={sendHint}
                disabled={!channel.canSend(options)}
                onClick={send}
              />
            )}
          </div>
        )}
        <input
          ref={picker}
          type="file"
          multiple
          hidden
          onChange={({ target }) => {
            if (target.files?.length) onFiles(target.files);
            // The same file can be picked again.
            target.value = '';
          }}
        />
        {search && (
          // A press in the list leaves the focus in the text field.
          <div className="sd-ai-chat__mentions" onMouseDown={(event) => event.preventDefault()}>
            <strong id={id + 'heading'}>{t('mention-heading')}</strong>
            {isListed ? (
              <div role="listbox" id={id + 'list'} aria-labelledby={id + 'heading'}>
                {items.map((item, index) => {
                  const reason = reasonAgainst(item);
                  const { group } = item;
                  return (
                    <Fragment key={item.kind + ':' + item.id}>
                      {group && group !== items[index - 1]?.group && (
                        <small className="sd-ai-chat__group" role="presentation">
                          {group}
                        </small>
                      )}
                      <button
                        type="button"
                        role="option"
                        id={id + index}
                        tabIndex={-1}
                        aria-selected={index === active}
                        disabled={!!reason}
                        onClick={() => choose(item)}
                      >
                        {item.icon ? glyph(item.icon) : <GlyphFileText />}
                        <Entry
                          label={item.label}
                          hint={reason || item.sub || item.description || item.kind}
                        />
                      </button>
                    </Fragment>
                  );
                })}
              </div>
            ) : (
              <small role="status">
                {search.status === 'loading'
                  ? t('searching')
                  : search.status === 'error'
                    ? t('mention-error')
                    : search.query
                      ? t('empty-query', { q: search.query })
                      : t('no-results')}
              </small>
            )}
            {search.status === 'error' && (
              <SdButton
                size="sm"
                type="text"
                title={t('retry')}
                onClick={() => {
                  if (field.current) look(field.current);
                }}
              />
            )}
            {(rules.limit !== undefined || pins.length > 0) && (
              <small>{t('pin-count', { k: pinCount, n: pinLimit })}</small>
            )}
          </div>
        )}
      </div>
      {!isCommand && <small className="sd-ai-chat__disclaimer">{disclaimer}</small>}
    </div>
  );
}

/** Two lines of a menu. */
function Entry({ label, hint }: { label: string; hint: string }) {
  return (
    <span className="sd-ai-chat-entry">
      {label} <small>{hint}</small>
    </span>
  );
}

/** A file that goes with the next message. */
function Draft({
  draft: { id, file, status, error, previewUrl, uploaded },
  frame: { channel, t },
  onOpen,
}: {
  draft: AttachmentDraft;
  frame: ChatFrame;
  onOpen: (url: string) => void;
}) {
  const { name, size, type } = file;
  const url = previewUrl ?? (type.startsWith('image/') ? safeAiLink(uploaded?.href) : null);
  const problem =
    error === 'size'
      ? t('size-limit', { n: channel.config.maxFileMB })
      : error === 'type'
        ? t('invalid-type')
        : error === 'upload'
          ? t('upload-error')
          : '';
  return (
    <div className="sd-ai-chat__file" data-status={status}>
      {url ? (
        <Thumbnail name={name} url={url} onOpen={() => onOpen(url)} />
      ) : status === 'uploading' ? (
        <Spinner />
      ) : error ? (
        <GlyphCircleAlert />
      ) : (
        <GlyphFileText />
      )}
      <span>
        <strong>{name}</strong>{' '}
        <small>
          {status === 'uploading' ? t('uploading') : [sizeText(size), problem].filter(Boolean).join(' · ')}
        </small>
      </span>
      <SdButton
        size="sm"
        type="text"
        prefixIcon={<GlyphX />}
        tooltip={t('remove-file') + ' ' + name}
        onClick={() => channel.removeAttachment(id)}
      />
    </div>
  );
}

/**
 * Writes over a part of the text. `setRangeText` would do the same, but React does not notice it, and then ignores the
 * next input that brings back the text it knows.
 */
function put(area: HTMLTextAreaElement, text: string, start: number, end: number): void {
  const { value } = area;
  area.value = value.slice(0, start) + text + value.slice(end);
  area.setSelectionRange(start + text.length, start + text.length);
}

/** Lets the text field grow where the browser does not do it. */
function fit(area: HTMLTextAreaElement): void {
  if (globalThis.CSS?.supports?.('field-sizing', 'content') !== false) return;
  area.style.height = 'auto';
  area.style.height = Math.min(MAX_HEIGHT, area.scrollHeight) + 'px';
}

/** Scrolls only the list. */
function reveal(option: HTMLElement | null): void {
  const list = option?.closest('[role=listbox]');
  if (!option || !list) return;
  const { top, bottom } = option.getBoundingClientRect();
  const frame = list.getBoundingClientRect();
  if (top < frame.top) list.scrollTop -= frame.top - top;
  else if (bottom > frame.bottom) list.scrollTop += bottom - frame.bottom;
}
