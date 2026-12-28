// Adapted from SDCoreJS Angular v19 at 085d4788d (components/code-editor/src/code-editor.component), MIT.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { SdUtilities } from '../../../utilities/extensions/index.js';
import { GlyphCheck, GlyphCopy } from '../../icon/src/lucide.js';
import { highlight, loadedPrism, loadPrism, type Piece } from './highlighter.js';
import { ariaName } from '../../../core/aria-name.js';

export type CodeLanguage = 'html' | 'typescript' | 'json' | 'css' | 'scss';

export interface SdCodeEditorProps {
  /** Text, or with `json` any value, which is shown formatted. */
  model?: unknown;
  language?: CodeLanguage;
  /** A CSS length. The code scrolls beyond it. */
  maxHeight?: string;
  /** Shows the code without letting the user change it. */
  viewed?: boolean;
  /** Name for a screen reader. Defaults to the language. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** With `json` it gets the parsed value, or the text as long as that is not valid JSON. */
  onModelChange?: (value: unknown) => void;
  /** The text as it was typed, also while it is not valid JSON. */
  onTextChange?: (text: string) => void;
  /** For a form: the id of its message or helper text. */
  describedBy?: string;
  /** For a form: marks the text field as invalid. */
  invalid?: boolean;
  /** For a form: tells that the text field has to be filled in. */
  required?: boolean;
}

function textOf(model: unknown, language: CodeLanguage, circular: string): string {
  if (typeof model === 'string') return model;
  if (model === undefined || model === null) return '';
  if (language !== 'json') return String(model);
  try {
    return JSON.stringify(model, null, 2) ?? '';
  } catch {
    return '// ' + circular;
  }
}
function valueOf(text: string, language: CodeLanguage): unknown {
  if (language !== 'json') return text;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Prism as soon as it is loaded. Until then, and without the package, the code has no colors. */
const subscribe = (changed: () => void) => {
  if (!loadedPrism())
    void loadPrism().then(changed, (error: unknown) =>
      console.warn('[SdCodeEditor] ' + (error as Error).message),
    );
  return () => {};
};
const usePrism = () => useSyncExternalStore(subscribe, loadedPrism, () => undefined);

const draw = (piece: Piece, index: number) =>
  piece.type ? (
    <span key={index} className={piece.type}>
      {typeof piece.content === 'string' ? piece.content : piece.content.map(draw)}
    </span>
  ) : (
    (piece.content as string)
  );

/** Code with colors. While it can be edited, an invisible text field lies over the colored text. */
export function SdCodeEditor({
  model,
  language = 'typescript',
  maxHeight = '500px',
  viewed,
  autoId,
  onModelChange,
  onTextChange,
  describedBy,
  invalid,
  required,
  ...names
}: SdCodeEditorProps) {
  const { t } = useSdI18n();
  const circular = t('core.component.code-editor.circular');
  const [state, setState] = useState(() => ({
    model,
    language,
    text: textOf(model, language, circular),
    own: undefined as { value: unknown } | undefined,
  }));
  let { text } = state;
  if (!Object.is(state.model, model) || state.language !== language) {
    // The value the user just typed comes back from the owner. Its text stays as it was typed.
    const echo = state.own && Object.is(state.own.value, model);
    if (!echo) text = textOf(model, language, circular);
    setState({ model, language, text, own: echo ? state.own : undefined });
  }
  const prism = usePrism();
  const colored = useMemo(() => highlight(prism, text, language), [prism, text, language]);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function change(next: string) {
    const value = valueOf(next, language);
    setState((current) => ({ ...current, text: next, own: { value } }));
    onModelChange?.(value);
    onTextChange?.(next);
  }
  async function copy() {
    if (!text) return;
    try {
      await SdUtilities.copyToClipboard(text);
    } catch {
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }

  const name = ariaName(names) ?? language.toUpperCase();
  return (
    <div className="sd-code-editor" data-viewed={!!viewed} data-autoid={autoId || undefined}>
      <div className="sd-code-editor__header">
        <span className="sd-code-editor__dots" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span className="sd-code-editor__language">
          {language.toUpperCase()}{' '}
          <small>{t(`core.component.code-editor.${viewed ? 'viewed' : 'editing'}`)}</small>
        </span>
        <button
          type="button"
          className="sd-code-editor__copy"
          data-copied={copied || undefined}
          data-autoid={autoId ? autoId + '-copy' : undefined}
          onClick={() => void copy()}
        >
          {copied ? <GlyphCheck /> : <GlyphCopy />}
          {t(`core.component.code-editor.${copied ? 'copied' : 'copy'}`)}
        </button>
      </div>
      <div
        className="sd-code-editor__content"
        style={{ maxHeight }}
        {...(viewed && { tabIndex: 0, role: 'group', 'aria-label': name })}
      >
        <div className="sd-code-editor__layers">
          {!viewed && (
            <textarea
              className="sd-code-editor__input"
              aria-label={name}
              aria-describedby={describedBy}
              aria-invalid={invalid || undefined}
              aria-required={required || undefined}
              data-autoid={autoId ? autoId + '-input' : undefined}
              value={text}
              onChange={(event) => change(event.target.value)}
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
            />
          )}
          {/* No pre or code element: what an application gives those would move the text away from the cursor. */}
          <div className="sd-code-editor__code" {...(viewed ? { role: 'code' } : { 'aria-hidden': true })}>
            {colored.map(draw)}
            {/* The last line stays visible while it is empty. */}
            {'\n'}
          </div>
        </div>
      </div>
    </div>
  );
}
