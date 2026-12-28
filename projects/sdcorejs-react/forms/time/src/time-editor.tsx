import { useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { Input, type InputRef } from 'antd';
import { GlyphClock, GlyphX } from '../../../components/icon/src/lucide.js';
import type { Size } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../core/index.js';
import { inputSizes } from '../../input/src/input.adapter.js';
import type { FieldFlag } from '../../models/src/field-flag.js';
import type { ISdFormConfiguration, SdCustomValidator, SdForm, SdViewedInput } from '../../models/index.js';
import { sdCompleteTimeDigits, sdTimeToMinutes, sdNormalizeTime } from './time-value.js';
import { TimePanel } from './time-panel.js';

export interface TimeProps<M> extends ISdFormConfiguration {
  model?: M;
  name?: string;
  autoId?: string | null;
  form?: SdForm;
  label?: string;
  helperText?: string;
  size?: Size;
  min?: string | null;
  max?: string | null;
  step?: number | string | null;
  required?: FieldFlag;
  clearable?: FieldFlag;
  disabled?: FieldFlag;
  readonly?: FieldFlag;
  viewed?: SdViewedInput;
  hideInlineError?: FieldFlag;
  inlineError?: string;
  hyperlink?: string | null;
  validator?: SdCustomValidator<M>;
  /** Replace the label of a static view. */
  renderLabel?: (label: string | undefined) => ReactNode;
  /** Replace the text of a static view. A custom view takes the place of hyperlink. */
  renderView?: (value: M, text: string) => ReactNode;
  onModelChange?: (value: M) => void;
  onSdChange?: (value: M) => void;
  onSdFocus?: () => void;
  onSdBlur?: (value: M) => void;
}
export interface EditorRef {
  focus(): void;
  open(): void;
}
export function minuteStep(step?: number | string | null) {
  const n = Number(step);
  return Number.isFinite(n) && n > 0 ? Math.max(1, Math.trunc(n)) : 1;
}
function format(minutes: number) {
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
}
interface EditorProps extends Pick<
  TimeProps<string>,
  'size' | 'min' | 'max' | 'appearance' | 'autoId' | 'onSdFocus'
> {
  required: boolean;
  disabled: boolean;
  readonly: boolean;
  clearable: boolean;
  invalid: boolean;
  message?: string;
  id: string;
  name: string;
  label: string;
  value: string;
  placeholder?: string;
  error?: string;
  description?: string;
  step: number;
  inline: boolean;
  ref?: Ref<EditorRef>;
  onInput: (value: string) => void;
  /** Receives the time when leaving the field completed it. The model follows with the next render. */
  onBlur: (completed: string | null) => void;
  /** Enter ends the text without leaving the field. */
  onFinish: () => void;
}
export function TimeEditor({
  ref,
  id,
  name,
  label,
  placeholder,
  error,
  invalid,
  message,
  description,
  value,
  step,
  min,
  max,
  required,
  disabled,
  readonly,
  clearable,
  inline,
  appearance,
  size,
  autoId,
  onInput,
  onBlur,
  onFinish,
  onSdFocus,
}: EditorProps) {
  const { t } = useSdI18n();
  const input = useRef<InputRef>(null);
  const [initial, setInitial] = useState<string>();
  const canEdit = !disabled && !readonly;
  const first = sdTimeToMinutes(min) ?? 0;
  const last = sdTimeToMinutes(max) ?? 1439;
  /** The user is done, so fewer digits are a time as well. */
  function complete() {
    const next = canEdit ? sdCompleteTimeDigits(value, true) : null;
    if (next) onInput(next);
    return next;
  }
  const picker = t('core.form.time.open-picker');
  function open() {
    if (!canEdit) return;
    setInitial(sdNormalizeTime(value) ?? format(first));
  }
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus(), open }));
  return (
    <>
      <Input
        ref={input}
        id={id}
        name={name}
        aria-label={label}
        placeholder={placeholder ?? 'HH:mm'}
        value={value}
        disabled={disabled}
        readOnly={readonly}
        required={required}
        autoComplete="off"
        autoCorrect="off"
        inputMode="numeric"
        maxLength={5}
        size={inputSizes[size ?? 'md']}
        variant={inline ? 'borderless' : appearance === 'fill' ? 'filled' : 'outlined'}
        classNames={{ root: 'sd-time__editor sd-input__control', input: 'sd-input__editor' }}
        data-autoid={autoId || undefined}
        data-value={value}
        data-empty={!value}
        data-disabled={disabled}
        data-required={required}
        data-invalid={invalid}
        data-error-message={message}
        status={error ? 'error' : undefined}
        aria-invalid={!!error}
        aria-describedby={description}
        onChange={(e) => {
          if (!canEdit) return;
          const text = e.target.value;
          const { inputType, isComposing } = e.nativeEvent as InputEvent;
          // Four digits remain after someone deletes the colon. Completing them would bring it back.
          const typed = !isComposing && (!inputType || inputType.startsWith('insert'));
          onInput((typed && sdCompleteTimeDigits(text)) || text);
        }}
        onFocus={onSdFocus}
        onBlur={() => onBlur(complete())}
        onKeyDown={(e) => {
          // Some browsers report the keys of an input method only with this code.
          if (!canEdit || e.nativeEvent.isComposing || e.keyCode === 229) return;
          // Enter submits a form without leaving the field.
          if (e.key === 'Enter') {
            complete();
            onFinish();
          }
          if (e.altKey && e.key === 'ArrowDown') {
            e.preventDefault();
            open();
            return;
          }
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
          e.preventDefault();
          const current = sdTimeToMinutes(value) ?? first;
          onInput(format(Math.min(last, Math.max(first, current + (e.key === 'ArrowUp' ? step : -step)))));
        }}
        suffix={
          <>
            {canEdit && clearable && !required && value !== '' && (
              <button
                type="button"
                className="sd-input__clear"
                aria-label={t('core.form.time.clear')}
                onClick={() => {
                  onInput('');
                  input.current?.focus();
                }}
              >
                <GlyphX />
              </button>
            )}
            <button
              className="sd-input__picker"
              aria-label={picker + ' · ' + label}
              type="button"
              disabled={!canEdit}
              aria-haspopup="dialog"
              aria-expanded={initial !== undefined}
              aria-controls={initial !== undefined ? id + '-panel' : undefined}
              onClick={() => (initial === undefined ? open() : setInitial(undefined))}
            >
              <GlyphClock />
            </button>
          </>
        }
      />
      {canEdit && initial !== undefined && (
        <TimePanel
          id={id + '-panel'}
          autoId={autoId || undefined}
          label={picker + ' · ' + label}
          initial={initial}
          min={min}
          max={max}
          step={step}
          close={(restore) => {
            setInitial(undefined);
            if (restore) input.current?.focus();
          }}
          apply={(next) => {
            setInitial(undefined);
            onInput(next);
            input.current?.focus();
          }}
        />
      )}
    </>
  );
}
