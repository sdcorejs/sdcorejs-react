// Adapted from SDCoreJS Angular v19 at 085d4788d (components/editor/src/editor.component), MIT.
import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { Tooltip } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import { useOwn } from '../../../core/use-own.js';
import { FieldLabel } from '../../../forms/label/src/label.component.js';
import { fieldFlag } from '../../../forms/models/src/field-flag.js';
import { useSdFormControl } from '../../../forms/models/index.js';
import { useOptionalSdServices } from '../../../services/index.js';
import { sdSanitizeEditorHtml } from '../../../utilities/extensions/index.js';
import type { SdEditorEngine } from '../../editor-engine/src/engine/editor-engine.js';
import type { SdEditorImportDiagnostic } from '../../editor-engine/src/engine/editor-engine.models.js';
import { EditDebounce } from '../../editor-engine/src/surface/edit-cadence.js';
import { SdEditorSurface } from '../../editor-engine/src/surface/editor-surface.component.js';
import { useSource } from '../../editor-engine/src/surface/use-source.js';
import { GlyphCircleAlert } from '../../icon/src/lucide.js';
import { useEditorConfiguration } from './editor.configuration.js';
import { EditorUploads } from './editor-uploads.js';
import type { SdEditorProps } from './editor.types.js';
import { useTextLength } from './text-length.js';

/** After the last change, in ms. */
const PAUSE = 100;

/** A field for formatted text. Its value is HTML that is safe to show. */
export function SdEditor({ ref, ...props }: SdEditorProps) {
  const { t } = useSdI18n();
  const services = useOptionalSdServices();
  const configuration = useEditorConfiguration(props.configurationKey);
  const imageConfig = { ...props.option?.imageConfig };
  imageConfig.uploadFn ??= configuration?.upload;
  const { label, helperText, height = '250px', maxHeight = '250px' } = props;
  const generated = useId();
  const [value, setOwn] = useOwn(props.model === null ? '' : props.model, '');
  const [source, emitted] = useSource(value);
  const length = useTextLength(value);
  const max = props.maxlength ?? undefined;
  const exceeded = max !== undefined && !!length && length > max;
  const field = useSdFormControl<string>({
    form: props.form,
    name: props.name || generated,
    model: value,
    empty: !length,
    disabled: fieldFlag(props.disabled),
    readonly: fieldFlag(props.readonly),
    required: fieldFlag(props.required),
    requiredMessage: t('core.component.editor.required'),
    validationError: exceeded ? t('core.component.editor.maxlength', { max }) : undefined,
    inlineError: props.inlineError,
    validator: props.validator,
  });
  const { disabled, readonly, required } = field;
  const error = field.touched && field.errorMessage;

  const [engine, setEngine] = useState<SdEditorEngine | null>(null);
  const [importDiagnostics, setDiagnostics] = useState<readonly SdEditorImportDiagnostic[]>([]);
  const now = {
    ...{ imageConfig, editable: !disabled && !readonly },
    warn: (...message: Parameters<typeof t>) => services?.notify.warning(t(...message)),
    change(html: string) {
      const next = sdSanitizeEditorHtml(html);
      field.markAsDirty();
      emitted(next);
      setOwn(next);
      props.onModelChange?.(next);
      props.onSdChange?.(next);
    },
  };
  const latest = useRef(now);
  useLayoutEffect(() => {
    latest.current = now;
  });
  const uploads = useRef<EditorUploads>(undefined);
  const cadence = useRef<EditDebounce>(undefined);
  function stop() {
    cadence.current?.cancel();
    uploads.current?.destroy();
  }
  useEffect(() => stop, []);
  // The same text as before can be a new document too.
  useEffect(() => engine?.setContent(source.content), [engine, source]);

  useImperativeHandle(ref, () => ({
    formControl: field,
    importDiagnostics,
    async upload() {
      if (imageConfig.uploadMode !== 'immediate') {
        if (!imageConfig.uploadFn) throw new Error('[SdEditor] There is no function to save pictures.');
        await uploads.current?.upload();
      }
      // The application hears of the saved addresses first. An answer before that looks like an edit after saving.
      cadence.current?.flush();
      return engine?.getHtml() ?? value;
    },
    focusEditor() {
      if (!disabled) engine?.focus();
    },
  }));

  const id = generated + 'text';
  const hideInlineError = fieldFlag(props.hideInlineError);
  return (
    <div
      className="sd-input sd-editor"
      data-autoid={props.autoId ? 'components-editor-' + props.autoId : undefined}
      data-disabled={String(disabled)}
      data-empty={String(!value)}
      data-invalid={!!error || undefined}
    >
      {label && <FieldLabel id={id} label={label} required={required} />}
      <SdEditorSurface
        content={source.content}
        disabled={disabled}
        readonly={readonly}
        placeholder={props.placeholder}
        height={height}
        maxHeight={maxHeight}
        uploadEnabled={!!imageConfig.uploadFn}
        label={label}
        id={id}
        describedBy={error ? generated + 'error' : helperText ? generated + 'hint' : undefined}
        invalid={!!error}
        onEngineReady={(ready) => {
          stop();
          cadence.current = new EditDebounce(
            (html) => latest.current.editable && latest.current.change(html),
            PAUSE,
          );
          uploads.current = new EditorUploads(
            ready,
            () => latest.current.imageConfig,
            (...message) => latest.current.warn(...message),
          );
          setEngine(ready);
        }}
        onSourceChange={() => {
          cadence.current?.cancel();
          if (disabled || readonly) uploads.current?.invalidateWork();
          else uploads.current?.invalidateSource();
        }}
        onChange={(html) => {
          if (disabled || readonly) return;
          uploads.current?.pruneRemoved();
          cadence.current?.push(html);
        }}
        onCompositionChange={(composing) => cadence.current?.compose(composing)}
        onFocus={props.onSdFocus}
        onBlur={(event) => {
          props.onSdBlur?.(event);
          field.markAsTouched();
        }}
        onDiagnostics={(diagnostics) => {
          setDiagnostics(diagnostics);
          props.onImportWarning?.(diagnostics);
        }}
        onFilesSelected={(files) => void uploads.current?.selectFiles(files)}
      />
      <div className="sd-input__details">
        {error ? (
          <>
            <span
              role="alert"
              id={generated + 'error'}
              className={hideInlineError ? 'sd-input__hidden' : 'sd-input__error'}
            >
              {error}
            </span>
            {hideInlineError && (
              <Tooltip title={error}>
                <GlyphCircleAlert className="sd-input__error" aria-hidden="true" />
              </Tooltip>
            )}
          </>
        ) : (
          helperText && <span id={generated + 'hint'}>{helperText}</span>
        )}
        {!!max && length !== null && !hideInlineError && !disabled && (
          <span className="sd-input__counter" data-exceeded={exceeded}>
            {length}/{max}
          </span>
        )}
      </div>
    </div>
  );
}
