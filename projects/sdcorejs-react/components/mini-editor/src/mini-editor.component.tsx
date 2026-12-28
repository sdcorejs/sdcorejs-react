// Adapted from SDCoreJS Angular v19 at 085d4788d (components/mini-editor/src/mini-editor.component), MIT.
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { useOwn } from '../../../core/use-own.js';
import type { SdEditorEngine } from '../../editor-engine/src/engine/editor-engine.js';
import type { SdEditorImportDiagnostic } from '../../editor-engine/src/engine/editor-engine.models.js';
import { EditThrottle } from '../../editor-engine/src/surface/edit-cadence.js';
import { SdEditorSurface } from '../../editor-engine/src/surface/editor-surface.component.js';
import { useSource } from '../../editor-engine/src/surface/use-source.js';
import type { SdMiniEditorOption, SdMiniEditorProps } from './mini-editor.types.js';
import { ariaName } from '../../../core/aria-name.js';

/** Between two changes for the application, in ms. */
const SPAN = 500;
const NO_OPTION: SdMiniEditorOption = {};

/** A short editor for comments and messages. It holds the same documents as `SdEditor`. */
export function SdMiniEditor({ ref, ...props }: SdMiniEditorProps) {
  const { option = NO_OPTION, disabled = false } = props;
  const { outputFormat: format = 'html', enableMention, mentionConfig } = option;
  const [value, setOwn] = useOwn(props.value === null ? '' : props.value, '');
  const [source, emitted] = useSource(value);
  const [engine, setEngine] = useState<SdEditorEngine | null>(null);
  const [importDiagnostics, setDiagnostics] = useState<readonly SdEditorImportDiagnostic[]>([]);
  const now = {
    ...{ disabled, format, value },
    change(content: string) {
      emitted(content);
      setOwn(content);
      props.onValueChange?.(content);
      option.onChange?.(content);
    },
  };
  const latest = useRef(now);
  useLayoutEffect(() => {
    latest.current = now;
  });
  const cadence = useRef<EditThrottle>(undefined);
  useEffect(() => () => cadence.current?.cancel(), []);
  // The same text as before can be a new document too. The surface knows about another format.
  useEffect(() => engine?.setContent(source.content, latest.current.format), [engine, source]);

  useImperativeHandle(ref, () => ({
    importDiagnostics,
    setContent(content) {
      emitted(content);
      setOwn(content);
      cadence.current?.cancel();
      engine?.setContent(content, format);
    },
    getContent: () => engine?.getContent() ?? value,
    getHtmlContent: () => engine?.getHtml() ?? (format === 'html' ? value : ''),
    focusEditor() {
      if (!disabled) engine?.focus();
    },
    insertMention(item) {
      if (!engine || !enableMention || disabled || importDiagnostics.length) return;
      const marker = item.marker ?? mentionConfig?.feeds?.[0]?.marker ?? '@';
      engine.insertMention({ ...item, marker });
      option.onMentionSelect?.({ id: item.id, name: item.name, text: marker + item.name });
    },
    getMentions: () => engine?.getMentions() ?? [],
  }));

  return (
    <div
      className="sd-mini-editor"
      data-autoid={props.autoId ? 'components-mini-editor-' + props.autoId : undefined}
    >
      <SdEditorSurface
        variant="compact"
        content={source.content}
        format={format}
        disabled={disabled}
        placeholder={option.placeholder}
        height={option.height}
        maxHeight={option.maxHeight}
        label={ariaName(props)}
        mentionFeeds={enableMention ? mentionConfig?.feeds : undefined}
        onEngineReady={(ready) => {
          cadence.current?.cancel();
          cadence.current = new EditThrottle(
            (content) => !latest.current.disabled && latest.current.change(content),
            SPAN,
          );
          setEngine(ready);
        }}
        onSourceChange={(reason) =>
          reason === 'format' ? cadence.current?.convert() : cadence.current?.cancel()
        }
        onFormatChange={(content) => {
          // Without a text the format can not hold the document. The changes wait until it gets one that can.
          if (content !== undefined && !disabled)
            cadence.current?.converted(content === value ? undefined : content);
        }}
        onCompositionChange={(composing) => cadence.current?.compose(composing)}
        onChange={(content) => {
          if (!disabled) cadence.current?.push(content);
        }}
        onFocus={(event) => {
          props.onFocus?.(event);
          option.onFocus?.(event);
        }}
        onBlur={(event) => {
          props.onBlur?.(event);
          option.onBlur?.(event);
        }}
        onDiagnostics={(diagnostics) => {
          setDiagnostics(diagnostics);
          props.onImportWarning?.(diagnostics);
        }}
        onMentionSelected={option.onMentionSelect}
      />
    </div>
  );
}
