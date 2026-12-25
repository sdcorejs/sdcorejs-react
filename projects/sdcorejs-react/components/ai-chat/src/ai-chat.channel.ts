// Adapted from SDCoreJS Angular v19 at 085d4788d (components/ai-chat/src/ai-chat.store), MIT.
import { ValueChannel, type SdValueObserver } from '../../../services/subscription.js';
import { SD_AI_CHAT_EN, type SdAiChatLabel, type Translate } from './ai-chat.labels.js';
import {
  DEFAULT_AI_CHAT_CONFIG,
  type SdAiAnswer,
  type SdAiApplyResult,
  type SdAiAsk,
  type SdAiAttachment,
  type SdAiAuthor,
  type SdAiChange,
  type SdAiChangeResult,
  type SdAiChatAdapter,
  type SdAiContext,
  type SdAiFeedback,
  type SdAiLimit,
  type SdAiMessage,
  type SdAiNotice,
  type SdAiPart,
  type SdAiPin,
  type SdAiProfile,
  type SdAiProposalState,
  type SdAiRequest,
  type SdAiSession,
  type SdAiSessionSummary,
  type SdAiStreamEvent,
  type SdAiStreamStatus,
  type SdAiTier,
} from './ai-chat.model.js';
import { answerTo, listen, listenOnce } from './ai-chat.stream.js';

export type ChatConfiguration = typeof DEFAULT_AI_CHAT_CONFIG;

export interface AttachmentDraft {
  readonly id: string;
  readonly file: File;
  readonly status: 'uploading' | 'ready' | 'error';
  readonly error?: 'size' | 'type' | 'upload';
  readonly uploaded?: SdAiAttachment;
  /** An address of the picked image that lives as long as the draft. */
  readonly previewUrl?: string;
}

export interface SendOptions {
  readonly profile: SdAiProfile;
  readonly context: readonly SdAiContext[];
  readonly tier: SdAiTier;
  readonly notice: SdAiNotice | null;
  /** In place of the draft. */
  readonly text?: string;
  readonly choiceId?: string;
  readonly answers?: readonly SdAiAnswer[];
  readonly author?: SdAiAuthor | null;
  /** Forget the messages before. */
  readonly replace?: boolean;
}

interface Turn {
  readonly messageId: string;
  readonly request: SdAiRequest;
  /** Where the parts with an id stand in the message. */
  readonly parts: Map<string, number>;
  stop?: () => void;
}

/** What the user did in one session. It stays when another session opens. The keys come from `keyOf`. */
export interface SessionDetails {
  readonly pins: readonly SdAiPin[];
  /** Nothing can be sent as long as there is one. */
  readonly limit: SdAiLimit | null;
  readonly limitActions: ReadonlyMap<string, 'pending' | 'done'>;
  readonly answers: ReadonlyMap<string, readonly SdAiAnswer[]>;
  readonly submitted: ReadonlySet<string>;
  /** Proposals that the page is busy with. */
  readonly pending: ReadonlySet<string>;
  /** The changes of a proposal that are ticked. Those of the proposal itself without an entry. */
  readonly selection: ReadonlyMap<string, readonly string[]>;
  readonly results: ReadonlyMap<string, readonly SdAiChangeResult[]>;
  readonly proposals: ReadonlyMap<string, SdAiProposalState>;
  readonly applied: ReadonlyMap<string, readonly SdAiChange[]>;
  /** The option that was picked in a message. */
  readonly choices: ReadonlyMap<string, string>;
  readonly feedback: ReadonlyMap<string, SdAiFeedback>;
}

export interface ChatState {
  readonly sessionId: string;
  readonly messages: readonly SdAiMessage[];
  readonly sessions: readonly SdAiSessionSummary[];
  readonly draft: string;
  /** The one that the user picked. */
  readonly tier: SdAiTier | undefined;
  readonly attachments: readonly AttachmentDraft[];
  readonly running: boolean;
  /** A session is on its way. */
  readonly loading: boolean;
  readonly streamStatus: SdAiStreamStatus | null;
  readonly details: SessionDetails;
}

const NO_DETAILS: SessionDetails = {
  pins: [],
  limit: null,
  limitActions: new Map(),
  answers: new Map(),
  submitted: new Set(),
  pending: new Set(),
  selection: new Map(),
  results: new Map(),
  proposals: new Map(),
  applied: new Map(),
  choices: new Map(),
  feedback: new Map(),
};

/** Names a proposal, a group of questions or the action of a limit in a message. */
export const keyOf = (messageId: string, id: string): string => JSON.stringify([messageId, id]);

const withEntry = <T>(map: ReadonlyMap<string, T>, key: string, value: T) => new Map(map).set(key, value);
function without<T>(map: ReadonlyMap<string, T>, ...keys: string[]): ReadonlyMap<string, T> {
  const next = new Map(map);
  for (const key of keys) next.delete(key);
  return next;
}
const withoutItem = (set: ReadonlySet<string>, ...keys: string[]) =>
  new Set([...set].filter((key) => !keys.includes(key)));

let sequence = 0;
/** `randomUUID` is missing on a page without HTTPS. */
const nextId = (): string => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${++sequence}`;

const SECRET =
  /((?:mật\s*khẩu|password|api[\s_-]*key|token)\s*(?:(?:[:=]|\bis\b)\s*|\s+))(?:"[^"\n]+"|'[^'\n]+'|[^\s,;]+)/giu;

/** Puts dots in place of what stands after "password", "mật khẩu", "token" or "API key". */
export const maskSecrets = (text: string): string => text.replace(SECRET, '$1••••••');

const locksInput = (notice: SdAiNotice | null) => notice?.kind === 'offline' || !!notice?.lockInput;
const locks = (limit: SdAiLimit) => limit.lockInput ?? limit.code === 'quota';

type Proposal = Extract<SdAiPart, { type: 'proposal' }>;

const english: Translate = (label: SdAiChatLabel) => SD_AI_CHAT_EN[label];

/**
 * The conversations of one key: the open session, its messages and what is being typed. Every chat with this key shows
 * the same one, so a conversation goes on when it moves from a button to a page.
 */
export class AiChatChannel {
  readonly #state = new ValueChannel<ChatState>({
    sessionId: nextId(),
    messages: [],
    sessions: [],
    draft: '',
    tier: undefined,
    attachments: [],
    running: false,
    loading: false,
    streamStatus: null,
    details: NO_DETAILS,
  });
  #translate: Translate = english;

  readonly #requests = new Map<string, SdAiRequest>();
  readonly #details = new Map<string, SessionDetails>();
  readonly #saved = new Map<string, SdAiSession>();
  readonly #uploads = new Map<string, () => void>();
  #turn: Turn | undefined;
  #stopLoad: (() => void) | undefined;
  #stopHistory: (() => void) | undefined;

  constructor(
    readonly key: string,
    readonly adapter: SdAiChatAdapter | null,
    readonly config: ChatConfiguration,
  ) {}

  get state(): SdValueObserver<ChatState> {
    return this.#state;
  }
  get #now(): ChatState {
    return this.#state.value;
  }
  #set(changes: Partial<ChatState>): void {
    this.#state.next({ ...this.#now, ...changes });
  }
  /** A page can answer after the user went to another session. */
  #setDetails(change: (old: SessionDetails) => Partial<SessionDetails>, sessionId = this.#now.sessionId) {
    const old = this.#details.get(sessionId) ?? NO_DETAILS;
    const details = { ...old, ...change(old) };
    this.#details.set(sessionId, details);
    if (sessionId === this.#now.sessionId) this.#set({ details });
  }
  #setMessage(id: string, change: (message: SdAiMessage) => SdAiMessage): void {
    this.#set({ messages: this.#now.messages.map((item) => (item.id === id ? change(item) : item)) });
  }

  get uploading(): boolean {
    return this.#now.attachments.some(({ status }) => status === 'uploading');
  }
  get lastAnswer(): SdAiMessage | undefined {
    return this.#now.messages.filter(({ role }) => role === 'ai').at(-1);
  }

  /** Follows the language of the last chat that showed it. */
  speak(translate: Translate): void {
    this.#translate = translate;
  }
  setDraft(draft: string): void {
    this.#set({ draft });
  }
  setTier(tier: SdAiTier): void {
    this.#set({ tier });
  }
  clearLimit(): void {
    this.#setDetails(() => ({ limit: null }));
  }
  pin(item: SdAiPin): void {
    this.#setDetails(({ pins }) => ({ pins: [...pins, item] }));
  }
  unpin({ kind, id }: SdAiPin): void {
    this.#setDetails(({ pins }) => ({ pins: pins.filter((pin) => pin.kind !== kind || pin.id !== id) }));
  }
  setFeedback(feedback: SdAiFeedback): void {
    this.#setDetails((old) => ({ feedback: withEntry(old.feedback, feedback.messageId, feedback) }));
  }

  // Sending.

  canSend(options: Pick<SendOptions, 'notice' | 'text' | 'answers' | 'choiceId'>): boolean {
    const { running, loading, details, attachments, draft } = this.#now;
    const isAnswer = options.answers !== undefined || options.choiceId !== undefined;
    const text = (options.text ?? draft).trim();
    if (!this.adapter || running || loading || details.limit || locksInput(options.notice)) return false;
    // An answer to a question leaves the draft and its files alone.
    if (isAnswer) return !!text;
    return (
      !this.uploading &&
      text.length <= this.config.maxChars &&
      (!!text || attachments.some(({ status }) => status === 'ready'))
    );
  }

  send(options: SendOptions): boolean {
    if (!this.canSend(options)) return false;
    const { sessionId, messages, draft, attachments, details } = this.#now;
    const typed = (options.text ?? draft).trim();
    const text = this.#mask(typed);
    const isAnswer = options.answers !== undefined || options.choiceId !== undefined;
    const files = isAnswer ? [] : attachments.flatMap(({ uploaded }) => uploaded ?? []);
    const pins = details.pins.length ? { pins: details.pins } : {};
    const request: SdAiRequest = {
      requestId: nextId(),
      sessionId,
      sessionKey: this.key,
      profileKey: options.profile.key,
      capabilities: [...options.profile.capabilities],
      context: [...options.context],
      text,
      attachments: files,
      tier: options.tier,
      choiceId: options.choiceId,
      ...(options.answers && { answers: this.#maskAnswers(options.answers) }),
      ...pins,
    };
    const message: SdAiMessage = {
      id: nextId(),
      role: 'user',
      parts: [{ type: 'text', markdown: text }],
      status: 'done',
      createdAt: new Date().toISOString(),
      attachments: files,
      masked: typed !== text,
      ...(options.author && { author: options.author }),
      ...pins,
    };
    if (!isAnswer) this.#resetDraft();
    this.#set({ messages: [...(options.replace ? [] : messages), message] });
    this.#start(request, nextId());
    return true;
  }

  #mask(text: string): string {
    return this.config.maskSecrets ? maskSecrets(text) : text;
  }
  #maskAnswers(answers: readonly SdAiAnswer[]): readonly SdAiAnswer[] {
    return answers.map((answer) =>
      answer.otherText ? { ...answer, otherText: this.#mask(answer.otherText) } : answer,
    );
  }

  stop(): void {
    const turn = this.#turn;
    if (!turn) return;
    this.#finish(turn, 'stopped');
    try {
      this.adapter?.stop(turn.request.requestId);
    } catch {
      // For the user the answer has stopped.
    }
  }

  /** An answer can not be written again while the page has something of it. */
  canReplay(message: SdAiMessage): boolean {
    const { limitActions, pending, proposals } = this.#now.details;
    return !message.parts.some((part) => {
      if (part.type === 'limit')
        return part.action && limitActions.get(keyOf(message.id, part.action.id)) === 'pending';
      if (part.type !== 'proposal') return false;
      const key = keyOf(message.id, part.id);
      return pending.has(key) || ['used', 'saved'].includes(proposals.get(key) ?? 'pending');
    });
  }

  retry(messageId: string, notice: SdAiNotice | null): boolean {
    const last = this.lastAnswer;
    const canRetry =
      last?.status === 'stopped' ||
      last?.parts.some((part) => part.type === 'error' && part.retryable && part.code !== 'quota');
    return !!canRetry && this.#replay(messageId, notice);
  }

  canRegenerate(messageId: string): boolean {
    const last = this.lastAnswer;
    return (
      last?.id === messageId &&
      last.status === 'done' &&
      this.#requests.has(messageId) &&
      this.canReplay(last)
    );
  }

  regenerate(messageId: string, notice: SdAiNotice | null): boolean {
    return this.canRegenerate(messageId) && this.#replay(messageId, notice);
  }

  /** Answers a question of the last message with one of its options. */
  pickChoice(messageId: string, { id, label }: { id: string; label: string }, options: SendOptions): boolean {
    const { messages, details } = this.#now;
    if (messages.at(-1)?.id !== messageId || details.choices.has(messageId)) return false;
    if (!this.send({ ...options, text: label, choiceId: id })) return false;
    this.#setDetails(({ choices }) => ({ choices: withEntry(choices, messageId, id) }));
    return true;
  }

  setAnswer(messageId: string, ask: SdAiAsk, answer: SdAiAnswer): void {
    const key = keyOf(messageId, ask.id);
    this.#setDetails(({ answers }) => {
      const others = (answers.get(key) ?? []).filter(({ questionKey }) => questionKey !== answer.questionKey);
      return { answers: withEntry(answers, key, [...others, answer]) };
    });
  }

  /** Sends the answers to all questions of a group as one message. */
  submitAnswers(messageId: string, ask: SdAiAsk, options: SendOptions): boolean {
    const key = keyOf(messageId, ask.id);
    const { messages, details } = this.#now;
    if (messages.at(-1)?.id !== messageId || details.submitted.has(key)) return false;
    if (!options.profile.capabilities.includes('ask-back')) return false;
    const drafts = details.answers.get(key) ?? [];
    const answers: SdAiAnswer[] = [];
    const lines: string[] = [];
    for (const question of ask.questions) {
      const questionKey = question.key;
      const draft = drafts.find((item) => item.questionKey === questionKey);
      const option = question.options.find(({ id }) => id === draft?.optionId);
      const otherText = question.allowOther ? draft?.otherText?.trim().slice(0, 200) : undefined;
      if (option) answers.push({ questionKey, optionId: option.id });
      else if (otherText) answers.push({ questionKey, otherText });
      else if (question.required === false) continue;
      else return false;
      lines.push((question.short ?? question.question) + ': ' + (option?.label ?? otherText));
    }
    if (!answers.length || !this.send({ ...options, text: lines.join('\n'), answers })) return false;
    this.#setDetails((old) => ({
      answers: withEntry(old.answers, key, this.#maskAnswers(answers)),
      submitted: new Set(old.submitted).add(key),
    }));
    return true;
  }

  // Proposals and limits, which the page answers.

  proposalState(messageId: string, proposalId: string): SdAiProposalState {
    return this.#now.details.proposals.get(keyOf(messageId, proposalId)) ?? 'pending';
  }

  /** The ticked changes. */
  selectedChanges(messageId: string, { id, changes }: Proposal): readonly SdAiChange[] {
    const selection = this.#now.details.selection.get(keyOf(messageId, id));
    return changes.filter(({ key, selected }) => (selection ? selection.includes(key) : selected !== false));
  }

  toggleChange(message: SdAiMessage, proposal: Proposal, change: string): void {
    const key = keyOf(message.id, proposal.id);
    if (message.status !== 'done' || this.#now.details.pending.has(key)) return;
    const selected = this.selectedChanges(message.id, proposal).map((item) => item.key);
    const next = selected.includes(change)
      ? selected.filter((item) => item !== change)
      : [...selected, change];
    this.#setDetails(({ selection }) => ({ selection: withEntry(selection, key, next) }));
  }

  /** `changes` are those the page has now. */
  setProposal(
    messageId: string,
    proposalId: string,
    state: SdAiProposalState,
    changes?: readonly SdAiChange[],
    sessionId?: string,
  ): void {
    const key = keyOf(messageId, proposalId);
    this.#setDetails((old) => {
      const isOnPage = state === 'used' || state === 'saved';
      const applied = !isOnPage
        ? without(old.applied, key)
        : state === 'used' && changes
          ? withEntry(old.applied, key, changes)
          : old.applied;
      return { applied, proposals: withEntry(old.proposals, key, state) };
    }, sessionId);
  }

  /** Every draft on the page was saved or thrown away. */
  setDrafts(state: 'saved' | 'discarded'): void {
    for (const { id, parts } of this.#now.messages)
      for (const part of parts)
        if (part.type === 'proposal' && this.proposalState(id, part.id) === 'used')
          this.setProposal(id, part.id, state);
  }

  /**
   * Lets the page apply or undo changes. `tell` hands it `complete`, which it has to call while it is told. A promise
   * keeps the proposal busy. Answers whether it was called, and `undone` runs when all changes are gone again.
   */
  changeProposal(
    messageId: string,
    { id }: Proposal,
    action: 'apply' | 'undo',
    changes: readonly SdAiChange[],
    tell: (complete: (result: SdAiApplyResult | Promise<SdAiApplyResult>) => void) => void,
    undone?: () => void,
  ): boolean {
    const key = keyOf(messageId, id);
    const { sessionId, details } = this.#now;
    if (details.pending.has(key)) return true;
    let isAnswered = false;
    const settle = (result: SdAiApplyResult) => {
      if (!result) return;
      let left = action === 'apply' ? changes : [];
      if (result === true) this.#setDetails(({ results }) => ({ results: without(results, key) }), sessionId);
      else {
        // A change that the page did not mention was refused.
        const rows = changes.map(
          (change) => result.find((row) => row.key === change.key) ?? { key: change.key, ok: false },
        );
        this.#setDetails(({ results }) => ({ results: withEntry(results, key, rows) }), sessionId);
        left = changes.filter((change) =>
          rows.some((row) => row.key === change.key && row.ok === (action === 'apply')),
        );
      }
      const state = left.length ? 'used' : action === 'undo' ? 'undone' : 'pending';
      this.setProposal(messageId, id, state, left, sessionId);
      if (state === 'undone' && this.#now.sessionId === sessionId) undone?.();
    };
    tell((result) => {
      if (isAnswered) return;
      isAnswered = true;
      this.#setDetails(({ pending }) => ({ pending: new Set(pending).add(key) }), sessionId);
      void Promise.resolve(result)
        .then(settle, () => undefined)
        .then(() => this.#setDetails(({ pending }) => ({ pending: withoutItem(pending, key) }), sessionId));
    });
    return isAnswered;
  }

  /** Lets the page ask for more. `tell` hands it `complete`, which it has to call while it is told. */
  requestLimitAction(
    messageId: string,
    actionId: string,
    tell: (complete: (result: boolean | Promise<boolean>) => void) => void,
  ): void {
    const key = keyOf(messageId, actionId);
    const { sessionId, details } = this.#now;
    if (details.limitActions.has(key)) return;
    const set = (state?: 'pending' | 'done') =>
      this.#setDetails(
        ({ limitActions }) => ({
          limitActions: state ? withEntry(limitActions, key, state) : without(limitActions, key),
        }),
        sessionId,
      );
    set('pending');
    let isAnswered = false;
    const complete = (result: boolean | Promise<boolean>) => {
      if (isAnswered) return;
      isAnswered = true;
      void Promise.resolve(result).then(
        (isDone) => set(isDone ? 'done' : undefined),
        () => set(),
      );
    };
    tell(complete);
    complete(false);
  }

  // Files.

  /** Answers `limit` when the message has no room for another image. */
  addAttachment(file: File): 'limit' | undefined {
    const { adapter, config } = this;
    const isImage = file.type.startsWith('image/');
    const images = this.#now.attachments.filter((item) => item.file.type.startsWith('image/'));
    if (isImage && images.length >= config.maxImages) return 'limit';
    const id = nextId();
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    const isAccepted = config.accept.split(',').some((value) => {
      const entry = value.trim().toLowerCase();
      if (entry.endsWith('/*')) return file.type.startsWith(entry.slice(0, -1));
      return entry === extension || entry === file.type;
    });
    const isTooLarge = file.size > config.maxFileMB * 1024 * 1024;
    const error = isTooLarge ? 'size' : !isAccepted ? 'type' : !adapter ? 'upload' : undefined;
    const previewUrl = isImage && !error ? URL.createObjectURL?.(file) : undefined;
    this.#set({
      attachments: [
        ...this.#now.attachments,
        { id, file, status: error ? 'error' : 'uploading', error, previewUrl },
      ],
    });
    if (error || !adapter) return undefined;
    let isDone = false;
    const settle = (uploaded?: SdAiAttachment) => {
      if (isDone) return;
      isDone = true;
      this.#uploads.get(id)?.();
      this.#uploads.delete(id);
      const result: Partial<AttachmentDraft> = uploaded
        ? { status: 'ready', uploaded }
        : { status: 'error', error: 'upload' };
      this.#set({
        attachments: this.#now.attachments.map((item) => (item.id === id ? { ...item, ...result } : item)),
      });
    };
    const stop = listen((signal) => adapter.upload(file, signal), {
      next(event) {
        if (event.kind === 'done')
          settle({ id: event.id, name: file.name, size: file.size, mime: file.type, href: event.href });
      },
      error: () => settle(),
      complete: () => settle(),
    });
    if (isDone) stop();
    else
      this.#uploads.set(id, () => {
        isDone = true;
        stop();
      });
    return undefined;
  }

  removeAttachment(id: string): void {
    this.#uploads.get(id)?.();
    this.#uploads.delete(id);
    const url = this.#now.attachments.find((item) => item.id === id)?.previewUrl;
    if (url) URL.revokeObjectURL(url);
    this.#set({ attachments: this.#now.attachments.filter((item) => item.id !== id) });
  }

  #resetDraft(): void {
    for (const { id } of this.#now.attachments) this.removeAttachment(id);
    this.#set({ draft: '' });
  }

  // Sessions.

  /** Reads the list again. Those of this visit stand in it too. */
  refreshSessions(): void {
    const { adapter } = this;
    this.#stopHistory?.();
    if (!adapter) return;
    this.#stopHistory = listenOnce(
      () => adapter.sessions(this.key),
      (remote = []) => {
        const byId = new Map(remote.map((item) => [item.id, item]));
        for (const { id, label, updatedAt, closed } of this.#saved.values())
          if (!byId.get(id)?.closed) byId.set(id, { id, label, updatedAt, closed });
        this.#set({
          sessions: [...byId.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        });
      },
      () => undefined,
    );
  }

  newSession(): void {
    this.#leave();
    this.#set({ sessionId: nextId(), messages: [], details: NO_DETAILS });
  }

  openSession(id: string): void {
    const { adapter } = this;
    if (id === this.#now.sessionId) return;
    this.#leave();
    const saved = this.#saved.get(id);
    if (saved) return this.#activate(saved);
    if (!adapter) return;
    this.#set({ loading: true });
    this.#stopLoad = listenOnce(
      (signal) => adapter.load(id, signal),
      (session) => {
        this.#set({ loading: false });
        if (session) this.#activate(session);
      },
      () => this.#set({ loading: false }),
    );
  }

  /** Tells the backend that the open session is over. */
  closeSession(): void {
    const { adapter } = this;
    const { sessionId, running, messages } = this.#now;
    if (!adapter || running || !messages.length) return;
    listenOnce(
      () => adapter.closeSession(sessionId),
      () => {
        const saved = this.#saved.get(sessionId);
        if (saved) this.#saved.set(sessionId, { ...saved, closed: true });
        this.#set({
          sessions: this.#now.sessions.map((item) =>
            item.id === sessionId ? { ...item, closed: true } : item,
          ),
        });
      },
      () => undefined,
    );
  }

  /** Keeps the open session for later. */
  #leave(): void {
    this.#stopLoad?.();
    if (this.#now.loading) this.#set({ loading: false });
    this.stop();
    this.#save();
    this.#resetDraft();
  }

  #activate({ id, messages, pins, limit }: SdAiSession): void {
    if (!this.#details.has(id)) {
      const last = messages
        .flatMap(({ parts }) => parts)
        .filter((part): part is SdAiLimit => part.type === 'limit' && locks(part))
        .at(-1);
      // `null` says that the limit of an old message does not count any more.
      const current = limit === undefined ? last : limit;
      this.#details.set(id, {
        ...NO_DETAILS,
        pins: pins ?? [],
        limit: current && locks(current) ? current : null,
      });
    }
    this.#set({ sessionId: id, messages, details: this.#details.get(id)! });
  }

  #save(): void {
    const { sessionId: id, messages, sessions } = this.#now;
    if (!messages.length) return;
    const known = sessions.find((item) => item.id === id) ?? this.#saved.get(id);
    const first = messages.find(({ role }) => role === 'user');
    const text = first?.parts.find((part) => part.type === 'text')?.markdown;
    const summary: SdAiSessionSummary = {
      id,
      label:
        known?.label ?? (text?.slice(0, 80) || first?.attachments?.[0]?.name || this.#translate('session')),
      updatedAt: messages.at(-1)?.createdAt ?? new Date().toISOString(),
      closed: known?.closed,
    };
    this.#saved.set(id, { ...summary, messages });
    this.#set({ sessions: [summary, ...sessions.filter((item) => item.id !== id)] });
  }

  // The answer.

  #replay(messageId: string, notice: SdAiNotice | null): boolean {
    const request = this.#requests.get(messageId);
    const message = this.lastAnswer;
    const { running, loading, details } = this.#now;
    if (!this.adapter || !request || message?.id !== messageId || !this.canReplay(message)) return false;
    if (running || loading || this.uploading || details.limit || locksInput(notice)) return false;
    // What the user did with the old answer goes with it.
    const keys = message.parts.flatMap((part) => {
      const id =
        part.type === 'limit' ? part.action?.id : 'id' in part && typeof part.id === 'string' ? part.id : '';
      return id ? [keyOf(messageId, id)] : [];
    });
    this.#setDetails((old) => ({
      selection: without(old.selection, ...keys),
      results: without(old.results, ...keys),
      proposals: without(old.proposals, ...keys),
      applied: without(old.applied, ...keys),
      answers: without(old.answers, ...keys),
      limitActions: without(old.limitActions, ...keys),
      submitted: withoutItem(old.submitted, ...keys),
      feedback: without(old.feedback, messageId),
      choices: without(old.choices, messageId),
    }));
    this.#start({ ...request, requestId: nextId() }, messageId);
    return true;
  }

  #start(request: SdAiRequest, id: string): void {
    const turn: Turn = { request, messageId: id, parts: new Map() };
    this.#turn = turn;
    this.#requests.set(id, request);
    this.#set({
      streamStatus: null,
      running: true,
      messages: [
        ...this.#now.messages.filter((message) => message.id !== id),
        {
          ...{ id, role: 'ai', parts: [], status: 'running' },
          tier: request.tier,
          createdAt: new Date().toISOString(),
        },
      ],
    });
    const stop = answerTo(this.adapter!, request, this.config.reconnectTimeoutMs, {
      next: (event) => this.#receive(turn, event),
      error: () => {
        const text = this.#translate('disconnected');
        this.#receive(turn, { type: 'error', code: 'network', text, retryable: true });
        this.#finish(turn, 'error');
      },
      complete: () => this.#finish(turn, 'done'),
    });
    if (this.#turn === turn) turn.stop = stop;
    else stop();
  }

  #receive(turn: Turn, event: SdAiStreamEvent): void {
    if (this.#turn !== turn) return;
    if (!('kind' in event)) return this.#addPart(turn, event);
    switch (event.kind) {
      case 'done':
        return this.#finish(turn, 'done', event.followups);
      case 'status':
        return this.#set({ streamStatus: event.status });
      case 'patch': {
        const { index, part } = event;
        const old = this.#now.messages.find(({ id }) => id === turn.messageId)?.parts[index];
        if (!old || (part.type && part.type !== old.type)) return;
        const next = { ...old, ...part, type: old.type } as SdAiPart;
        this.#watchLimit(next);
        return this.#setMessage(turn.messageId, (message) => ({
          ...message,
          parts: message.parts.map((item, at) => (at === index ? next : item)),
        }));
      }
      case 'part':
        return this.#addPart(turn, event.part, event.id, event.append);
      case 'error':
        return this.#addPart(turn, event.part);
    }
  }

  /** A part with a known id takes the place of the old one, or its text goes on. Steps always do. */
  #addPart(
    turn: Turn,
    part: SdAiPart,
    id = part.type === 'steps' ? 'steps' : undefined,
    append = false,
  ): void {
    this.#watchLimit(part);
    this.#setMessage(turn.messageId, (message) => {
      const at = id === undefined ? undefined : turn.parts.get(id);
      if (at === undefined) {
        if (id !== undefined) turn.parts.set(id, message.parts.length);
        return { ...message, parts: [...message.parts, part] };
      }
      const old = message.parts[at]!;
      const next =
        append && old.type === 'text' && part.type === 'text'
          ? { ...part, markdown: old.markdown + part.markdown, citations: part.citations ?? old.citations }
          : part;
      return { ...message, parts: message.parts.map((item, index) => (index === at ? next : item)) };
    });
  }

  #watchLimit(part: SdAiPart): void {
    if (part.type === 'limit' && locks(part)) this.#setDetails(() => ({ limit: part }));
  }

  #finish(turn: Turn, status: SdAiMessage['status'], followups?: readonly string[]): void {
    if (this.#turn !== turn) return;
    this.#turn = undefined;
    turn.stop?.();
    this.#set({ running: false, streamStatus: null });
    this.#setMessage(turn.messageId, (message) => ({
      ...message,
      status: status === 'done' && message.parts.some(({ type }) => type === 'error') ? 'error' : status,
      followups,
    }));
    this.#save();
  }
}

/** The conversations below one provider, by adapter, key and rules. */
export class AiChatStore {
  readonly #channels = new WeakMap<SdAiChatAdapter, Map<string, AiChatChannel>>();
  readonly #offline = new Map<string, AiChatChannel>();

  channel(
    key: string,
    adapter: SdAiChatAdapter | null,
    config: ChatConfiguration = DEFAULT_AI_CHAT_CONFIG,
  ): AiChatChannel {
    let channels = adapter ? this.#channels.get(adapter) : this.#offline;
    if (!channels) this.#channels.set(adapter!, (channels = new Map()));
    // Another rule for secrets or files must not see what was sent under the first one.
    const scope = JSON.stringify([key, Object.entries(config).sort(([a], [b]) => (a < b ? -1 : 1))]);
    const known = channels.get(scope);
    if (known) return known;
    const channel = new AiChatChannel(key, adapter, config);
    channels.set(scope, channel);
    return channel;
  }
}
