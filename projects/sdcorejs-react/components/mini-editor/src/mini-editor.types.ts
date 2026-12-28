// Adapted from SDCoreJS Angular v19 at 085d4788d (components/mini-editor/src/mini-editor.model), MIT.
import type { Ref } from 'react';
import type {
  SdEditorImportDiagnostic,
  SdEditorMentionFeed,
  SdEditorMentionItem,
} from '../../editor-engine/src/engine/editor-engine.models.js';

export type SdMiniEditorOutputFormat = 'html' | 'markdown';
export type SdMiniEditorMentionItem<T = unknown> = SdEditorMentionItem & { data?: T };

export interface SdMiniEditorMentionConfig {
  /** Each marker with its people, tags and so on: a list, or a function that looks for them. */
  feeds?: readonly SdEditorMentionFeed[];
}
export interface SdMiniEditorOption {
  /** What `value` is. Defaults to `html`. Another format converts the text that is there. */
  outputFormat?: SdMiniEditorOutputFormat;
  placeholder?: string;
  /** Smallest height of the text. */
  height?: string;
  /** The text scrolls from here on. */
  maxHeight?: string;
  /** Typing a marker shows the names of its feed. */
  enableMention?: boolean;
  mentionConfig?: SdMiniEditorMentionConfig;
  onChange?: (content: string) => void;
  onBlur?: (event: FocusEvent) => void;
  onFocus?: (event: FocusEvent) => void;
  /** A name was chosen, or came in through `insertMention`. */
  onMentionSelect?: (item: SdMiniEditorMentionItem) => void;
}

/** A name in the text. */
export interface SdMiniEditorMention {
  id: string;
  name: string;
  marker: string;
}
export interface SdMiniEditorRef {
  /** What of the content can not be shown or edited. */
  readonly importDiagnostics: readonly SdEditorImportDiagnostic[];
  /** Replaces the document. `value` and `onValueChange` are the usual way. */
  setContent(content: string): void;
  /** The text as it is now, in the format of the option. */
  getContent(): string;
  getHtmlContent(): string;
  focusEditor(): void;
  /** Where the cursor is. The marker defaults to that of the first feed. */
  insertMention(item: { id: string; name: string; marker?: string }): void;
  getMentions(): SdMiniEditorMention[];
}
export interface SdMiniEditorProps {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdMiniEditorRef>;
  option?: SdMiniEditorOption;
  /** Another text than the one that the editor gave out last replaces the document. */
  value?: string | null;
  /** At once for the first change, and then at most every 500 ms. */
  onValueChange?: (value: string) => void;
  /** Name of the text field for assistive technology. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string;
  /** Locks it. */
  disabled?: boolean;
  onBlur?: (event: FocusEvent) => void;
  onFocus?: (event: FocusEvent) => void;
  /** Gets an empty list when all of the content can be edited. */
  onImportWarning?: (diagnostics: readonly SdEditorImportDiagnostic[]) => void;
}
