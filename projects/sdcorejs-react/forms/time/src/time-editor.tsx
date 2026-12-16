import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Input, type InputRef } from 'antd';
import { ClockCircleOutlined, CloseOutlined } from '@ant-design/icons';
import type { Size } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../core/index.js';
import { SdModal, type SdModalRef } from '../../../components/modal/index.js';
import { SdButton } from '../../../components/button/index.js';
import { inputSizes } from '../../input/src/input.adapter.js';
import type { ISdFormConfiguration, SdCustomValidator, SdForm, SdViewedInput } from '../../models/index.js';
import { sdTimeToMinutes, sdNormalizeTime, sdValidateTime } from './time-value.js';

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
  required?: boolean;
  clearable?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  viewed?: SdViewedInput;
  hideInlineError?: boolean;
  inlineError?: string;
  hyperlink?: string | null;
  validator?: SdCustomValidator<M>;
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
  | 'size'
  | 'min'
  | 'max'
  | 'required'
  | 'disabled'
  | 'readonly'
  | 'clearable'
  | 'appearance'
  | 'autoId'
  | 'onSdFocus'
> {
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
  onBlur: () => void;
}
export function TimeEditor({
  ref,
  id,
  name,
  label,
  placeholder,
  error,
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
  onSdFocus,
}: EditorProps) {
  const { t } = useSdI18n();
  const input = useRef<InputRef>(null);
  const panel = useRef<SdModalRef>(null);
  const [draft, change] = useState('');
  const canEdit = !disabled && !readonly;
  const first = sdTimeToMinutes(min) ?? 0;
  const last = sdTimeToMinutes(max) ?? 1439;
  const picker = t('core.form.time.open-picker');
  function open() {
    if (!canEdit) return;
    change(sdNormalizeTime(value) ?? format(first));
    panel.current?.open();
  }
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus(), open }));
  const valid = !!draft && !sdValidateTime(draft, { min, max, step });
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
        size={inputSizes[size ?? 'md']}
        variant={inline ? 'borderless' : appearance === 'fill' ? 'filled' : 'outlined'}
        classNames={{ root: 'sd-time__editor sd-input__control', input: 'sd-input__editor' }}
        data-autoid={autoId || undefined}
        data-value={value}
        data-empty={!value}
        status={error ? 'error' : undefined}
        aria-invalid={!!error}
        aria-describedby={description}
        onChange={(e) => {
          if (canEdit) onInput(e.target.value);
        }}
        onFocus={onSdFocus}
        onBlur={onBlur}
        onKeyDown={(e) => {
          if (!canEdit || e.nativeEvent.isComposing) return;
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
                <CloseOutlined />
              </button>
            )}
            <button
              className="sd-input__picker"
              aria-label={picker + ' · ' + label}
              type="button"
              disabled={!canEdit}
              aria-haspopup="dialog"
              onClick={open}
            >
              <ClockCircleOutlined />
            </button>
          </>
        }
      />
      {canEdit && (
        <SdModal
          ref={panel}
          title={picker + ' · ' + label}
          width="330px"
          enableBackdropClose
          onSdClosed={() => input.current?.focus()}
        >
          <div className="sd-time__picker">
            <input
              aria-label={label}
              type="time"
              value={draft}
              min={sdNormalizeTime(min) ?? '00:00'}
              max={sdNormalizeTime(max) ?? '23:59'}
              step={step * 60}
              onChange={(e) => change(e.target.value)}
            />
            <SdButton
              type="fill"
              color="primary"
              title={t('core.form.time.confirm')}
              disabled={!valid}
              onClick={() => {
                if (valid) {
                  onInput(draft);
                  panel.current?.forceClose();
                }
              }}
            />
          </div>
        </SdModal>
      )}
    </>
  );
}
