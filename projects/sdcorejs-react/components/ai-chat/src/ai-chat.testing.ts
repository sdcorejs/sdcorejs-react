import type { ObserverLike } from '@sdcorejs/utils/models';
import { vi } from 'vitest';
import {
  SD_AI_PRESET,
  type SdAiChatAdapter,
  type SdAiProfile,
  type SdAiRequest,
  type SdAiSessionSummary,
  type SdAiStreamEvent,
  type SdAiUploadEvent,
} from './ai-chat.model.js';

/** An answer that a test sends piece by piece. */
export class Source<T> {
  #listener: ObserverLike<T> | undefined;
  isStopped = false;

  /** What an adapter returns. */
  readonly stream = {
    subscribe: (listener?: ObserverLike<T> | ((value: T) => void)) => {
      this.#listener = typeof listener === 'function' ? { next: listener } : listener;
      return {
        unsubscribe: () => {
          this.isStopped = true;
        },
      };
    },
  };
  next(...values: T[]): void {
    for (const value of values) this.#listener?.next?.(value);
  }
  error(reason: unknown = new Error('offline')): void {
    this.#listener?.error?.(reason);
  }
  complete(): void {
    this.#listener?.complete?.();
  }
}

/** A backend that answers when the test says so. */
export function fakeAdapter() {
  const replies: Source<SdAiStreamEvent>[] = [];
  const uploads: Source<SdAiUploadEvent>[] = [];
  const adapter = {
    send: vi.fn<SdAiChatAdapter['send']>(() => {
      const reply = new Source<SdAiStreamEvent>();
      replies.push(reply);
      return reply.stream;
    }),
    stop: vi.fn<SdAiChatAdapter['stop']>(),
    sessions: vi.fn<SdAiChatAdapter['sessions']>((): readonly SdAiSessionSummary[] => []),
    load: vi.fn<SdAiChatAdapter['load']>(() => new Source<never>().stream),
    closeSession: vi.fn<SdAiChatAdapter['closeSession']>(() => undefined),
    mention: vi.fn<SdAiChatAdapter['mention']>(() => []),
    upload: vi.fn<SdAiChatAdapter['upload']>(() => {
      const upload = new Source<SdAiUploadEvent>();
      uploads.push(upload);
      return upload.stream;
    }),
  };
  return {
    adapter: adapter as typeof adapter & Pick<SdAiChatAdapter, 'resume'>,
    replies,
    uploads,
    /** What was sent last. */
    request: (): SdAiRequest => adapter.send.mock.lastCall![0],
  };
}

export const profile: SdAiProfile = {
  key: 'contracts',
  name: 'Lumi',
  intro: 'I can read the open contract.',
  capabilities: SD_AI_PRESET.editor,
  suggestions: [{ label: 'Summarize the contract', icon: 'description' }, { label: 'List the dates' }],
};

/** Put together here, so that nothing in the sources looks like a real secret. */
export const secret = (name: string, value: string, sign = '='): string => name + sign + value;

export const pdf = (name = 'doc.pdf') => new File(['small'], name, { type: 'application/pdf' });
