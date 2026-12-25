// Adapted from SDCoreJS Angular v19 at 085d4788d (components/ai-chat/src/ai-chat.models), MIT.
import type { MaybeAsync } from '@sdcorejs/utils/models';

export type SdAiTier = 'fast' | 'standard' | 'strong';
export type SdAiLayout = 'panel' | 'page' | 'bubble' | 'inline' | 'command';

export interface SdAiCapabilityMap {
  'attach-file': true;
  'attach-image': true;
  mention: true;
  'choose-tier': true;
  cite: true;
  'ask-back': true;
  'show-steps': true;
  'show-table': true;
  propose: true;
  'fill-form': true;
  'generate-file': true;
  'run-action': true;
}

export type SdAiCapability = keyof SdAiCapabilityMap;

const readOnly: readonly SdAiCapability[] = ['cite', 'ask-back', 'show-steps', 'show-table'];
const assistant: readonly SdAiCapability[] = [
  'attach-file',
  'attach-image',
  'mention',
  'choose-tier',
  ...readOnly,
  'generate-file',
];

export const SD_AI_PRESET = {
  readOnly,
  assistant,
  editor: [...assistant, 'propose', 'fill-form'],
} satisfies Record<string, readonly SdAiCapability[]>;

export interface SdAiProfile {
  key: string;
  name: string;
  avatar?: string;
  intro: string;
  teaser?: string;
  tier?: SdAiTier;
  capabilities: readonly SdAiCapability[];
  suggestions: readonly { label: string; icon?: string }[];
}

export interface SdAiContext {
  kind: string;
  id: string;
  label: string;
  icon?: string;
}

export interface SdAiMentionItem extends SdAiContext {
  description?: string;
  group?: string;
  sub?: string;
  disabled?: string;
  pin?: boolean;
  version?: string;
}

export interface SdAiMentionResult {
  items: readonly SdAiMentionItem[];
  pinned?: number;
  limit?: number;
}

export interface SdAiPin extends SdAiContext {
  version?: string;
}
export interface SdAiAuthor {
  id: string;
  name: string;
  avatar?: string;
}
export interface SdAiSource {
  n: number;
  label: string;
  href?: string;
  kind?: string;
  ref?: unknown;
}
export interface SdAiQuestion {
  key: string;
  question: string;
  short?: string;
  options: readonly { id: string; label: string }[];
  allowOther?: boolean;
  required?: boolean;
}
export interface SdAiAsk {
  type: 'ask';
  id: string;
  intro?: string;
  questions: readonly SdAiQuestion[];
}
export interface SdAiAnswer {
  questionKey: string;
  optionId?: string;
  otherText?: string;
}
export interface SdAiLimit {
  type: 'limit';
  code: 'quota' | 'policy';
  text: string;
  retryAt?: string;
  action?: { id: string; label: string; doneLabel?: string };
  lockInput?: boolean;
}
export interface SdAiLimitActionEvent {
  messageId: string;
  actionId: string;
  complete(result: boolean | Promise<boolean>): void;
}
export interface SdAiChangeResult {
  key: string;
  ok: boolean;
  reason?: string;
}
export type SdAiApplyResult = boolean | readonly SdAiChangeResult[];
export type SdAiStreamStatus = 'reading' | 'generating' | 'saving' | 'reconnecting' | 'resumed';

export interface SdAiNotice {
  kind: 'offline' | 'readonly' | 'info';
  text: string;
  actionLabel?: string;
  lockInput?: boolean;
}

export interface SdAiChange {
  key: string;
  label: string;
  from: string;
  to: string;
  op?: 'add' | 'change' | 'remove';
  selected?: boolean;
}

export interface SdAiProposal {
  type: 'proposal';
  id: string;
  title: string;
  changes: readonly SdAiChange[];
  targetRoute?: string;
  targetLabel?: string;
}

export type SdAiPart = (
  | { type: 'steps'; items: readonly string[]; current: number; phase?: 'reconnecting' }
  | { type: 'text'; markdown: string; citations?: readonly number[] }
  | SdAiProposal
  | SdAiAsk
  | SdAiLimit
  | { type: 'sources'; items: readonly SdAiSource[] }
  | { type: 'choices'; question: string; options: readonly { id: string; label: string }[] }
  | {
      type: 'table';
      head: readonly string[];
      rows: readonly (readonly string[])[];
      cellTone?: readonly (readonly ('default' | 'danger')[])[];
    }
  | { type: 'file'; name: string; meta: string; href: string }
  | {
      type: 'error';
      code: 'network' | 'timeout' | 'quota' | 'blocked' | 'unknown';
      text: string;
      retryable: boolean;
      retryAt?: string;
    }
  | { type: 'custom'; block: string; data: unknown }
) & { fallbackText?: string };

export type SdAiStreamEvent =
  | SdAiPart
  | ({ eventId?: string } & (
      | { kind: 'part'; part: SdAiPart; id?: string; append?: boolean }
      | { kind: 'patch'; index: number; part: Partial<SdAiPart> }
      | { kind: 'status'; status: SdAiStreamStatus }
      | { kind: 'error'; part: Extract<SdAiPart, { type: 'error' }> }
      | { kind: 'done'; followups?: readonly string[] }
    ));

export interface SdAiAttachment {
  id: string;
  name: string;
  size: number;
  mime: string;
  href?: string;
}

export type SdAiUploadEvent =
  { kind: 'progress'; progress?: number } | { kind: 'done'; id: string; href?: string };

export interface SdAiMessage {
  id: string;
  role: 'user' | 'ai';
  parts: readonly SdAiPart[];
  status: 'running' | 'done' | 'stopped' | 'error';
  createdAt: string;
  followups?: readonly string[];
  tier?: SdAiTier;
  attachments?: readonly SdAiAttachment[];
  masked?: boolean;
  author?: SdAiAuthor;
  pins?: readonly SdAiPin[];
}

export interface SdAiSessionSummary {
  id: string;
  label: string;
  updatedAt: string;
  closed?: boolean;
}

export interface SdAiSession extends SdAiSessionSummary {
  pins?: readonly SdAiPin[];
  limit?: SdAiLimit | null;
  messages: readonly SdAiMessage[];
}

export interface SdAiRequest {
  requestId: string;
  sessionKey: string;
  sessionId: string;
  profileKey: string;
  tier: SdAiTier;
  capabilities: readonly SdAiCapability[];
  context: readonly SdAiContext[];
  text: string;
  attachments: readonly SdAiAttachment[];
  choiceId?: string;
  answers?: readonly SdAiAnswer[];
  pins?: readonly SdAiPin[];
}

/** What an adapter answers with: an async generator, an RxJS observable, a promise or the value itself. */
export type SdAiStream<T> = AsyncIterable<T> | MaybeAsync<T>;

/**
 * The backend of the chat. Keep one object: another adapter starts other conversations.
 *
 * `signal` is aborted when nobody waits for the answer any more. Pass it on to `fetch`.
 *
 * @example
 * ```ts
 * const adapter: SdAiChatAdapter = {
 *   async *send(request, signal) {
 *     const response = await fetch('/api/chat', { method: 'POST', body: JSON.stringify(request), signal });
 *     for await (const line of linesOf(response)) yield JSON.parse(line) as SdAiStreamEvent;
 *   },
 *   stop: (requestId) => void fetch('/api/chat/' + requestId, { method: 'DELETE' }),
 *   sessions: (key) => getJson('/api/sessions?key=' + encodeURIComponent(key)),
 *   load: (id) => getJson('/api/sessions/' + id),
 *   closeSession: (id) => post('/api/sessions/' + id + '/close'),
 *   mention: (query) => getJson('/api/mention?q=' + encodeURIComponent(query)),
 *   upload: async (file) => ({ kind: 'done', id: await uploadFile(file) }),
 * };
 * ```
 */
export interface SdAiChatAdapter {
  send(request: SdAiRequest, signal: AbortSignal): SdAiStream<SdAiStreamEvent>;
  /** Goes on with a lost answer. Without it a lost connection ends the answer with an error. */
  resume?(
    requestId: string,
    lastEventId: string | undefined,
    signal: AbortSignal,
  ): SdAiStream<SdAiStreamEvent>;
  /** The user stopped the answer. */
  stop(requestId: string): void;
  sessions(key: string): MaybeAsync<readonly SdAiSessionSummary[]>;
  load(sessionId: string, signal: AbortSignal): MaybeAsync<SdAiSession>;
  closeSession(id: string): MaybeAsync<unknown>;
  mention(
    query: string,
    context: readonly SdAiContext[],
    signal: AbortSignal,
  ): MaybeAsync<readonly SdAiMentionItem[] | SdAiMentionResult>;
  upload(file: File, signal: AbortSignal): SdAiStream<SdAiUploadEvent>;
}

export interface SdAiFeedback {
  messageId: string;
  value: 'up' | 'down' | null;
  reason?: string;
}

export type SdAiProposalState = 'pending' | 'used' | 'skipped' | 'saved' | 'undone' | 'discarded';

export interface SdAiProposalEvent {
  messageId: string;
  proposalId: string;
  changes: readonly SdAiChange[];
  force: boolean;
  complete(result: SdAiApplyResult | Promise<SdAiApplyResult>): void;
}

export interface SdAiPageActions {
  currentValue?(key: string): string | undefined;
  save?(): boolean | Promise<boolean>;
}

export interface SdAiChatConfig {
  shortcuts?: { panel: string; command: string };
  maxChars?: number;
  counterFrom?: number;
  maxFileMB?: number;
  maxImages?: number;
  maxPins?: number;
  reconnectTimeoutMs?: number;
  accept?: string;
  /** The line under the text field. @defaultValue that answers can be wrong */
  disclaimer?: string;
  maskSecrets?: boolean;
}

export const DEFAULT_AI_CHAT_CONFIG: Required<Omit<SdAiChatConfig, 'disclaimer'>> = {
  shortcuts: { panel: 'mod+j', command: 'mod+k' },
  maxChars: 4000,
  counterFrom: 3500,
  maxFileMB: 10,
  maxImages: 4,
  maxPins: 5,
  reconnectTimeoutMs: 30_000,
  accept: '.pdf,.docx,.xlsx,.png,.jpg,.jpeg,.gif,.webp',
  maskSecrets: true,
};
