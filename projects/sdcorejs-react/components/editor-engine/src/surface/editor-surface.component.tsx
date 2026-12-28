// Adapted from SDCoreJS Angular v19 at 085d4788d (components/editor-engine/src/surface/editor-surface.component), MIT.
import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react';
import { useSdI18n } from '../../../../core/index.js';
import type { I18nKey } from '../../../../i18n/index.js';
import { SdButton } from '../../../button/index.js';
import type { SdEditorEngine } from '../engine/editor-engine.js';
import type {
  SdEditorImportDiagnostic,
  SdEditorMentionFeed,
  SdEditorMentionItem,
  SdEditorSourceChangeReason,
} from '../engine/editor-engine.models.js';
import { useEditorModule } from './editor-loader.js';

export interface SdEditorSurfaceRef {
  /** Null until the packages of the editor are there. */
  readonly engine: SdEditorEngine | null;
}

export interface SdEditorSurfaceProps {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdEditorSurfaceRef>;
  /** Another text than the last one replaces the document. Changes of the user come out of `onChange`. */
  content?: string;
  format?: 'html' | 'markdown';
  /** `compact` has a short toolbar. It does not change what the document can hold. */
  variant?: 'full' | 'compact';
  editable?: boolean;
  /** Locks it. */
  disabled?: boolean;
  readonly?: boolean;
  placeholder?: string;
  mentionFeeds?: readonly SdEditorMentionFeed[];
  /** Shows the command to insert pictures. `onFilesSelected` gets the files. */
  uploadEnabled?: boolean;
  /** Of the text, as a CSS length. It grows with the text up to `maxHeight`. */
  height?: string;
  maxHeight?: string;
  /** Name of the text field for assistive technology. */
  label?: string;
  describedBy?: string;
  invalid?: boolean;
  /** Of the text field. */
  id?: string;
  /** Once, when the editor is there. */
  onEngineReady?: (engine: SdEditorEngine) => void;
  onChange?: (content: string) => void;
  /** Of the text, without the toolbar. */
  onFocus?: (event: FocusEvent) => void;
  onBlur?: (event: FocusEvent) => void;
  /** What of the content can not be shown or edited. An empty list when all of it can. */
  onDiagnostics?: (diagnostics: readonly SdEditorImportDiagnostic[]) => void;
  /** The document was replaced, may not be edited any more or got another format. */
  onSourceChange?: (reason: SdEditorSourceChangeReason) => void;
  /** The text in the new format. Without a text when the format can not hold it. */
  onFormatChange?: (content: string | undefined) => void;
  /** An input method starts or ends to compose letters. */
  onCompositionChange?: (composing: boolean) => void;
  onMentionSelected?: (item: SdEditorMentionItem) => void;
  onFilesSelected?: (files: File[]) => void;
}

interface TextOptions {
  label: string;
  describedBy: string | undefined;
  id: string | undefined;
  disabled: boolean;
  readonly: boolean;
  invalid: boolean;
  height: string | undefined;
  maxHeight: string | undefined;
}
/** The engine draws the text and, for content that it can not hold, a view of it. React has no hand in either. */
function describe({ editor }: SdEditorEngine, host: HTMLElement, options: TextOptions) {
  const { label, describedBy, disabled } = options;
  const text = editor.view.dom;
  const view = host.querySelector<HTMLElement>('.sd-editor-import-preview')!;
  for (const element of [text, view]) {
    element.setAttribute('aria-label', label);
    if (describedBy) element.setAttribute('aria-describedby', describedBy);
    else element.removeAttribute('aria-describedby');
    element.tabIndex = disabled ? -1 : 0;
    element.style.minHeight = options.height ?? '';
    element.style.maxHeight = options.maxHeight ?? '';
  }
  view.setAttribute('role', 'region');
  text.setAttribute('role', 'textbox');
  text.setAttribute('aria-multiline', 'true');
  text.setAttribute('aria-invalid', String(options.invalid));
  text.setAttribute('aria-readonly', String(options.readonly || (!editor.isEditable && !disabled)));
  text.setAttribute('aria-disabled', String(disabled));
  if (options.id) text.id = options.id;
  else text.removeAttribute('id');
}

/**
 * The same feeds as long as they ask for the same markers. Other ones would close the open list, and the list of an
 * owner is often a new one with each letter.
 */
function useFeeds(feeds: readonly SdEditorMentionFeed[] | undefined) {
  const latest = useRef(feeds);
  useLayoutEffect(() => {
    latest.current = feeds;
  });
  const key = JSON.stringify(
    feeds?.map((feed) => ({ ...feed, feed: undefined, itemRenderer: 'itemRenderer' in feed || undefined })),
  );
  return useMemo(() => {
    const settings = key ? (JSON.parse(key) as Omit<SdEditorMentionFeed, 'feed'>[]) : undefined;
    return settings?.map((setting, index): SdEditorMentionFeed => ({
      ...setting,
      feed: (query) => {
        const feed = latest.current?.[index]?.feed ?? [];
        return typeof feed === 'function' ? feed(query) : feed;
      },
    }));
  }, [key]);
}

/**
 * The editor of `SdEditor` and `SdMiniEditor` without a form field around it. It owns the engine, and shows the toolbar
 * and what is wrong with the content.
 */
export function SdEditorSurface({ ref, ...props }: SdEditorSurfaceProps) {
  const { content = '', format = 'html', variant = 'full' } = props;
  const { disabled = false, readonly = false, uploadEnabled = false, invalid = false } = props;
  const { placeholder, height, maxHeight, describedBy, id } = props;
  const { t } = useSdI18n();
  const editable = props.editable !== false && !disabled && !readonly;
  const label = props.label || t('core.component.editor.content');
  const { module, failed, retry } = useEditorModule();
  const [engine, setEngine] = useState<SdEditorEngine | null>(null);
  const [diagnostics, setDiagnostics] = useState<readonly SdEditorImportDiagnostic[]>([]);
  /** Counts the documents, for the toolbar. */
  const [source, setSource] = useState(0);
  // The toolbar shows the state of the text, which the engine keeps outside of React.
  const [, setRevision] = useState(0);
  const host = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const mentionLabel = t('core.component.editor.mentions');
  const mentionFeeds = useFeeds(props.mentionFeeds);
  const { onEngineReady, onChange, onFocus, onBlur, onDiagnostics, onSourceChange } = props;
  const { onFormatChange, onCompositionChange, onMentionSelected, onFilesSelected } = props;
  const now = {
    ...{ content, format, editable, placeholder, mentionFeeds, mentionLabel },
    ...{ onEngineReady, onChange, onFocus, onBlur, onDiagnostics, onSourceChange },
    ...{ onFormatChange, onCompositionChange, onMentionSelected },
  };
  const latest = useRef(now);
  useLayoutEffect(() => {
    latest.current = now;
  });
  useImperativeHandle(ref, () => ({ engine }), [engine]);

  const given = useRef({ content, format });
  useEffect(() => {
    if (!module) return;
    let isAlive = true;
    const { content, format, editable, placeholder, mentionFeeds } = latest.current;
    const send = (call: (now: typeof latest.current) => void) => {
      if (isAlive) call(latest.current);
    };
    given.current = { content, format };
    const engine = new module.SdEditorEngine(host.current!, {
      content,
      format,
      editable,
      placeholder,
      mentionFeeds,
      onChange: (value) => send((now) => now.onChange?.(value)),
      onFocus: (event) => send((now) => now.onFocus?.(event)),
      onBlur: (event) => send((now) => now.onBlur?.(event)),
      onDiagnostics: (values) =>
        send((now) => {
          setDiagnostics(values);
          now.onDiagnostics?.(values);
        }),
      onStateChange: () => send(() => setRevision((count) => count + 1)),
      onSourceChange: (reason) =>
        send((now) => {
          setSource((count) => count + 1);
          now.onSourceChange?.(reason);
        }),
      onFormatChange: (value) => send((now) => now.onFormatChange?.(value)),
      onCompositionStateChange: (composing) => send((now) => now.onCompositionChange?.(composing)),
      onMentionSelect: (item) => send((now) => now.onMentionSelected?.(item)),
      mentionLabel: () => latest.current.mentionLabel,
    });
    function show() {
      setEngine(engine);
      latest.current.onEngineReady?.(engine);
    }
    show();
    return () => {
      isAlive = false;
      setEngine(null);
      engine.destroy();
    };
  }, [module]);

  useEffect(() => {
    if (!engine) return;
    const last = given.current;
    given.current = { content, format };
    if (content !== last.content) engine.setContent(content, format);
    else if (format !== last.format) engine.setFormat(format);
  }, [engine, content, format]);
  useEffect(() => engine?.setEditable(editable), [engine, editable]);
  useEffect(() => engine?.setPlaceholder(placeholder), [engine, placeholder]);
  useEffect(() => engine?.setMentionFeeds(mentionFeeds), [engine, mentionFeeds]);
  useLayoutEffect(() => {
    const options = { label, describedBy, id, disabled, readonly, invalid, height, maxHeight };
    if (engine) describe(engine, host.current!, options);
  });

  function chooseFiles() {
    if (uploadEnabled && engine?.editor.isEditable) picker.current?.click();
  }
  const codes = [...new Set(diagnostics.map(({ code }) => code))];
  return (
    <div className="sd-editor-surface" data-variant={variant}>
      <div className="sd-editor-surface__box">
        {module && engine && (
          <module.EditorToolbar
            engine={engine}
            variant={variant}
            source={source}
            uploadEnabled={uploadEnabled}
            onRequestFiles={chooseFiles}
          />
        )}
        {!engine && (
          <div className="sd-editor-surface__source" style={{ minHeight: height, maxHeight }}>
            {content}
          </div>
        )}
        {/* The engine fills it. */}
        <div ref={host} className="sd-editor-surface__host" hidden={!engine} />
        <input
          ref={picker}
          type="file"
          accept="image/*"
          multiple
          hidden
          disabled={!uploadEnabled || !editable}
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = '';
            if (files.length && uploadEnabled && engine?.editor.isEditable) onFilesSelected?.(files);
          }}
        />
        {failed && (
          <div className="sd-editor-surface__failure" role="alert">
            {t('core.component.data-state.error.title')}
            <SdButton size="sm" type="outline" title={t('core.common.retry')} onClick={retry} />
          </div>
        )}
        {codes.length > 0 && (
          <div className="sd-editor-surface__warning" role="status">
            {codes.map((code) => (
              <div key={code}>{t(('core.component.editor.import.' + code) as I18nKey)}</div>
            ))}
            <details>
              <summary>{t('core.component.editor.import.details')}</summary>
              <ul>
                {diagnostics.map(({ path, detail }, index) => (
                  <li key={index}>{`${path}: ${detail}`}</li>
                ))}
              </ul>
            </details>
          </div>
        )}
      </div>
    </div>
  );
}
