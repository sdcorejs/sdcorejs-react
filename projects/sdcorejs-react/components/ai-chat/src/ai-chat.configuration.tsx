import { createContext, use, useMemo, useState, type ReactNode } from 'react';
import { useSdConfiguration } from '../../../core/index.js';
import { AiChatStore, type ChatConfiguration } from './ai-chat.channel.js';
import { chatTexts, type SdAiChatLabels, type Translate } from './ai-chat.labels.js';
import { DEFAULT_AI_CHAT_CONFIG, type SdAiChatAdapter, type SdAiChatConfig } from './ai-chat.model.js';

interface ChatContext {
  readonly store: AiChatStore;
  readonly adapter: SdAiChatAdapter | null;
  readonly configuration: SdAiChatConfig;
  readonly labels: SdAiChatLabels;
}
const Context = createContext<ChatContext | null>(null);

export interface SdAiChatProviderProps {
  /** The backend of the chat. Keep one object. Without one the chats say that they are not connected. */
  adapter?: SdAiChatAdapter | null;
  configuration?: SdAiChatConfig;
  /** Own texts in place of those of the chat. */
  labels?: SdAiChatLabels;
  children?: ReactNode;
}

/**
 * Connects the chats below it to a backend and keeps their conversations. Put it above all pages, so that a
 * conversation goes on when the user leaves one. What an inner provider leaves out comes from the outer one.
 */
export function SdAiChatProvider({ adapter, configuration, labels, children }: SdAiChatProviderProps) {
  const outer = use(Context);
  const [own] = useState(() => new AiChatStore());
  const value = useMemo<ChatContext>(
    () => ({
      store: outer?.store ?? own,
      adapter: adapter === undefined ? (outer?.adapter ?? null) : adapter,
      configuration: { ...outer?.configuration, ...configuration },
      labels: { ...outer?.labels, ...labels },
    }),
    [outer, own, adapter, configuration, labels],
  );
  return <Context value={value}>{children}</Context>;
}

/** The texts of the chat in the language of the user. */
export function useChatTexts(): Translate {
  const { language } = useSdConfiguration();
  const labels = use(Context)?.labels;
  return useMemo(() => chatTexts(language, labels), [language, labels]);
}

/** The conversation of a key. A chat without a provider has one of its own. */
export function useChannel(key: string) {
  const context = use(Context);
  const [own] = useState(() => new AiChatStore());
  const { disclaimer, ...rules } = context?.configuration ?? {};
  const config: ChatConfiguration = { ...DEFAULT_AI_CHAT_CONFIG, ...rules };
  return { channel: (context?.store ?? own).channel(key, context?.adapter ?? null, config), disclaimer };
}
