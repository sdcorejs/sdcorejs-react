import { useId, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { fieldFlag } from '../../models/src/field-flag.js';
import { useSdFormControl, type SdFormControl } from '../../models/index.js';
import { FieldLabel } from '../../label/src/label.component.js';
import { safeViewLink } from '../../input/src/input.adapter.js';
import { sdValidateTime, sdNormalizeTime } from './time-value.js';
import { TimeEditor, minuteStep, type TimeProps, type EditorRef } from './time-editor.js';
import { ariaName } from '../../../core/aria-name.js';

export type SdTimeModelValue = string | null | undefined;
export interface SdTimeProps extends TimeProps<SdTimeModelValue> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdTimeRef>;
  /** Shown while the field is empty. It does not replace the `label`. */
  placeholder?: string;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  floatLabel?: 'auto' | 'always';
}
export interface SdTimeRef extends EditorRef {
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl<SdTimeModelValue>;
  /** Empties the field, as its button does. */
  clear(): void;
}
export function SdTime({ ref, ...props }: SdTimeProps) {
  const { model, label, helperText, autoId, min, max } = props;
  const { t } = useSdI18n();
  const id = 'T' + useId();
  const editor = useRef<EditorRef>(null);
  const [draft, edit] = useState<{ base: SdTimeModelValue; text: string }>();
  if (draft && draft.base !== model) edit(undefined);
  const value = draft?.base === model && draft ? draft.text : (sdNormalizeTime(model) ?? model ?? '');
  const step = minuteStep(props.step);
  const code = sdValidateTime(value, { min, max, step });
  const name = ariaName(props);
  const field = useSdFormControl<SdTimeModelValue>({
    ...props,
    name: props.name ?? id,
    disabled: fieldFlag(props.disabled),
    readonly: fieldFlag(props.readonly),
    required: fieldFlag(props.required),
    empty: !value.trim(),
    requiredMessage: t('core.form.time.required'),
    validationError: code
      ? t(code === 'time' ? 'core.form.time.invalid' : `core.form.time.${code}`, {
          min: min ?? '',
          max: max ?? '',
          step,
        })
      : undefined,
    unfinished: code === 'time',
    onReset: () => edit(undefined),
  });
  const editable = !field.disabled && !field.readonly && !field.isViewed;
  const error = field.visibleErrorMessage;
  function commit(text: string) {
    if (!editable) return;
    field.markAsDirty();
    const next = sdNormalizeTime(text);
    if (!next && text.trim()) {
      edit({ base: model, text });
      return;
    }
    edit(undefined);
    if (next === (model ?? null)) return;
    props.onModelChange?.(next);
    props.onSdChange?.(next);
  }
  useImperativeHandle(ref, () => ({
    formControl: field,
    focus: () => editor.current?.focus(),
    open: () => editor.current?.open(),
    clear() {
      if (!editable || (!value && model == null)) return;
      field.markAsTouched();
      commit('');
    },
  }));
  const href = safeViewLink(props.hyperlink);
  return (
    <div className="sd-time sd-input" data-size={props.size ?? 'md'} data-inline={field.isInline}>
      {label &&
        (field.isViewed ? (
          <span className="sd-input__label">{props.renderLabel ? props.renderLabel(label) : label}</span>
        ) : (
          <FieldLabel id={id} label={label} required={field.required} />
        ))}
      {field.isViewed ? (
        props.renderView ? (
          props.renderView(model, value)
        ) : href ? (
          <a href={href}>{value || '--'}</a>
        ) : (
          <span>{value || '--'}</span>
        )
      ) : (
        <TimeEditor
          ref={editor}
          {...props}
          id={id}
          name={field.name}
          label={name || label || props.placeholder || field.name}
          autoId={autoId ? 'forms-time-' + autoId : undefined}
          value={value}
          step={step}
          inline={field.isInline}
          appearance={props.appearance ?? props.form?.appearance}
          disabled={field.disabled}
          readonly={field.readonly}
          required={field.required}
          clearable={fieldFlag(props.clearable)}
          invalid={!!field.visibleErrorMessage}
          message={field.errorMessage}
          error={error}
          description={error || helperText ? id + '-note' : undefined}
          onInput={commit}
          onFinish={field.markAsTouched}
          onBlur={(completed) => {
            field.markAsTouched();
            props.onSdBlur?.(completed ?? model);
          }}
        />
      )}
      {!field.isViewed && (error || helperText) && (
        <div className="sd-input__details">
          <span
            id={id + '-note'}
            role={error ? 'alert' : undefined}
            className={
              error ? (fieldFlag(props.hideInlineError) ? 'sd-input__hidden' : 'sd-input__error') : undefined
            }
          >
            {error || helperText}
          </span>
        </div>
      )}
    </div>
  );
}
