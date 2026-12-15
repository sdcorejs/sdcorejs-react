import { useId, useEffect, useRef, useState, useImperativeHandle } from 'react';
import { Input, Tooltip, type InputRef } from 'antd';
import { CloseOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import { useSdCore } from '../../../core/index.js';
import { useSdFormControl } from '../../models/index.js';
import { inputSizes, safeViewLink } from '../../input/src/input.adapter.js';
import { numberAdapter } from './number.adapter.js';
import type { SdInputNumberProps } from './input-number.types.js';

/** Number editor with localized grouping, sign constraints and paste-aware precision. */
export function SdInputNumber({ ref, ...props }: SdInputNumberProps) {
  const {
    configuration,
    i18n: { t },
  } = useSdCore();
  const { model, label, size = 'md', helperText } = props;
  const format = props.format ?? configuration.format.number;
  const adapter = numberAdapter(format, props.precision, props.type);
  const { decimalSeparator, thousandsSeparator } = adapter;
  const generated = useId();
  const id = props.id || 'N' + generated;
  const min = props.min == null ? undefined : Number(props.min);
  const max = props.max == null ? undefined : Number(props.max);
  const validationError =
    model == null
      ? undefined
      : min !== undefined && model < min
        ? t('core.form.input-number.min', { min })
        : max !== undefined && model > max
          ? t('core.form.input-number.max', { max })
          : undefined;
  const field = useSdFormControl<number>({
    ...props,
    name: props.name ?? id,
    validationError,
    requiredMessage: t('core.form.input-number.required'),
  });
  const { isInline, isViewed, required, disabled, readonly } = field;
  const error = field.touched && field.errorMessage;
  const editable = !readonly && !disabled && !isViewed;
  const input = useRef<InputRef>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const composing = useRef(false);
  const [draft, setDraft] = useState<{ display: string; value: typeof model; format: typeof format }>();
  if (draft && (!Object.is(draft.value, model) || draft.format !== format || !editable)) setDraft(undefined);
  const display = draft?.display ?? adapter.format(model);
  function change(next: number | null) {
    if (!editable || Object.is(model ?? null, next)) return;
    field.markAsDirty();
    props.onModelChange?.(next);
    props.onSdChange?.(next);
  }
  function read(text: string, end: number | null, paste = false) {
    if (!editable) return;
    if (composing.current || (!paste && text === '-' && props.type !== 'positive')) {
      setDraft({ value: model, display: text, format });
      return;
    }
    if (!text) {
      setDraft(undefined);
      change(null);
      return;
    }
    const next = adapter.parse(text, paste);
    if (!next) return;
    setDraft({ ...next, format });
    change(next.value);
    let left = adapter.ungroup(text.slice(0, end ?? text.length)).length;
    let caret = 0;
    while (caret < next.display.length && left > 0) if (next.display[caret++] !== thousandsSeparator) left--;
    queueMicrotask(() => {
      const node = input.current?.input;
      if (node?.value === next.display) node.setSelectionRange(caret, caret);
    });
  }
  function clear() {
    if (!editable || required || model == null) return;
    setDraft(undefined);
    change(null);
    props.onCleared?.();
    input.current?.focus();
  }
  function blur() {
    clearTimeout(timer.current);
    input.current?.blur();
  }
  useImperativeHandle(ref, () => ({
    formControl: field,
    decimalSeparator,
    thousandsSeparator,
    clear,
    blur,
    reValidate: field.reValidate,
    focus() {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => input.current?.focus(), 100);
    },
    enterInlineEdit() {
      if (isInline) input.current?.focus();
    },
  }));
  if (isViewed) {
    const href = safeViewLink(props.hyperlink);
    return (
      <div className="sd-input sd-input--view">
        {label && <span className="sd-input__label">{label}</span>}
        {props.renderView ? (
          props.renderView(model, display)
        ) : href ? (
          <a href={href}>{display || '--'}</a>
        ) : (
          <span>{display || '--'}</span>
        )}
      </div>
    );
  }
  const floating = props.labelPlacement !== 'top' && !isInline;
  return (
    <div className="sd-input sd-input-number" data-inline={isInline} data-size={size}>
      <div
        className="sd-input__field"
        data-floating={!!label && floating}
        data-raised={!!display || !!props.placeholder || props.floatLabel === 'always'}
      >
        {label && (
          <label htmlFor={id} className="sd-input__label">
            {label}
            {required && (
              <span className="sd-input__required" aria-hidden="true">
                {' '}
                *
              </span>
            )}
          </label>
        )}
        <Input
          id={id}
          ref={input}
          name={field.name}
          value={display}
          placeholder={props.placeholder || (floating || isInline ? label : undefined) || ''}
          size={inputSizes[size]}
          variant={
            isInline
              ? 'borderless'
              : (props.appearance ?? props.form?.appearance) === 'fill'
                ? 'filled'
                : 'outlined'
          }
          inputMode={props.inputmode ?? undefined}
          readOnly={readonly}
          disabled={disabled}
          required={required}
          autoComplete="off"
          autoCorrect="off"
          status={error ? 'error' : undefined}
          classNames={{ input: 'sd-input__editor', root: 'sd-input__control' }}
          aria-label={props['aria-label'] || (!label ? props.placeholder || field.name : undefined)}
          aria-invalid={!!error || undefined}
          aria-busy={field.pending || undefined}
          aria-describedby={error ? id + '-error' : helperText ? id + '-hint' : undefined}
          data-autoid={props.autoId ? 'forms-input-number-' + props.autoId : undefined}
          data-empty={String(model == null)}
          data-value={model ?? ''}
          data-disabled={String(disabled)}
          data-required={String(required)}
          data-invalid={String(!!field.visibleErrorMessage)}
          data-error-message={field.errorMessage}
          onChange={(event) => read(event.currentTarget.value, event.currentTarget.selectionStart)}
          onCompositionStart={() => {
            composing.current = true;
          }}
          onCompositionEnd={(event) => {
            composing.current = false;
            setDraft(undefined);
            read(event.currentTarget.value, event.currentTarget.selectionStart);
          }}
          onKeyDown={(event) => {
            if (event.key === thousandsSeparator && !event.ctrlKey && !event.metaKey) event.preventDefault();
          }}
          onPaste={(event) => {
            event.preventDefault();
            if (!editable) return;
            const text = adapter.clipboard(event.clipboardData.getData('text'));
            if (!text) return;
            const { selectionStart, selectionEnd, value } = event.currentTarget;
            const before = adapter.ungroup(value.slice(0, selectionStart ?? value.length)) + text;
            read(before + adapter.ungroup(value.slice(selectionEnd ?? value.length)), before.length, true);
          }}
          onFocus={() => {
            if (!disabled) {
              props.onSdFocus?.();
              if (props.onSdFocusForceBlur) {
                blur();
                props.onSdFocusForceBlur();
              }
            }
          }}
          onBlur={() => {
            field.markAsTouched();
            setDraft(undefined);
            props.onSdBlur?.(model ?? null);
          }}
          onKeyUp={(event) => {
            if (event.key !== 'Enter' || disabled || composing.current || event.nativeEvent.isComposing)
              return;
            props.onKeyupEnter?.(display);
            if (props.blurOnEnter) blur();
          }}
          suffix={
            <>
              {editable && props.clearable && model != null && !required && (
                <button
                  type="button"
                  className="sd-input__clear"
                  aria-label={t('core.form.select.clear')}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={clear}
                >
                  <CloseOutlined aria-hidden="true" />
                </button>
              )}
              {error && props.hideInlineError && (
                <Tooltip title={error}>
                  <ExclamationCircleOutlined className="sd-input__error" aria-hidden="true" />
                </Tooltip>
              )}
              {props.suffix}
            </>
          }
        />
      </div>
      <div className="sd-input__details">
        {error ? (
          <span
            role="alert"
            id={id + '-error'}
            className={props.hideInlineError ? 'sd-input__hidden' : 'sd-input__error'}
          >
            {error}
          </span>
        ) : (
          helperText && <span id={id + '-hint'}>{helperText}</span>
        )}
      </div>
    </div>
  );
}
