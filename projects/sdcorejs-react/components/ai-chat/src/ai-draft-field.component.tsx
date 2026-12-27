// Adapted from SDCoreJS Angular v19 at 085d4788d (components/ai-chat/src/ai-chat.directives), MIT.
import type { ReactNode } from 'react';
import { useChatTexts } from './ai-chat.configuration.js';

export interface SdAiDraftFieldProps {
  /** The value of the field comes from the chat and is not saved yet. */
  used?: boolean;
  /** Pass it on to `undoDraftField` of the chat. */
  onUndo?: () => void;
  children?: ReactNode;
}

/** Marks a field of a page as long as its value is a draft from the chat. */
export function SdAiDraftField({ used = false, onUndo, children }: SdAiDraftFieldProps) {
  const t = useChatTexts();
  return (
    <div className="sd-ai-draft-field" data-ai-draft={used ? '' : undefined}>
      {children}
      {used && (
        <span className="sd-ai-draft-field__badge" data-role="ai-draft-badge">
          {t('aiDraft')}{' '}
          <button type="button" onClick={() => onUndo?.()}>
            {t('undo')}
          </button>
        </span>
      )}
    </div>
  );
}
