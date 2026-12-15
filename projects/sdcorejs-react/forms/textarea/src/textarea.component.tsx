import { useEffect, useId, useImperativeHandle, useRef, type ComponentRef } from 'react';
import { Input, Tooltip } from 'antd';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import { NumberUtilities } from '@sdcorejs/utils/fns';
import { useSdI18n } from '../../../core/index.js';
import { useSdFormControl } from '../../models/index.js';
import { inputSizes } from '../../input/src/input.adapter.js';
import type { SdTextareaProps } from './textarea.types.js';

function validPattern(text: string, pattern: string) {
  try {
    return new RegExp(
      (pattern.startsWith('^') ? '' : '^') + pattern + (pattern.endsWith('$') ? '' : '$'),
    ).test(text);
  } catch {
    return false;
  }
}
const lengthLimit = (value: SdTextareaProps['maxlength']) =>
  NumberUtilities.isPositiveInteger(Number(value)) ? Number(value) : undefined;

/** Multiline controlled editor. Length limits validate and never truncate the model. */
export function SdTextarea({ ref, ...props }: SdTextareaProps) {
  const { t } = useSdI18n();
  const generated = useId();
  const id = props.id || 'T' + generated;
  const { label, model, helperText, pattern, size = 'md', rows = 5, hideInlineError } = props;
  const text = model ?? '';
  const max = lengthLimit(props.maxlength);
  const min = lengthLimit(props.minlength);
  const exceeded = max !== undefined && text.length > max;
  const validationError = !text
    ? undefined
    : min && text.length < min
      ? t('core.form.textarea.minlength', { min })
      : exceeded
        ? t('core.form.textarea.maxlength', { max })
        : pattern && !validPattern(text, pattern)
          ? t('core.form.textarea.invalid-pattern')
          : undefined;
  const field = useSdFormControl<string>({
    ...props,
    name: props.name ?? id,
    requiredMessage: t('core.form.textarea.required'),
    validationError,
  });
  const { isInline, isViewed, disabled, required, readonly } = field;
  const error = field.touched && field.errorMessage;
  const editor = useRef<ComponentRef<typeof Input.TextArea>>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useImperativeHandle(ref, () => ({
    formControl: field,
    focus() {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => editor.current?.focus(), 100);
    },
    blur() {
      clearTimeout(timer.current);
      editor.current?.blur();
    },
    enterInlineEdit() {
      if (isInline) editor.current?.focus();
    },
    getCurrentLength: () => text.length,
    isMaxlengthExceeded: () => exceeded,
  }));
  function change(value: string) {
    if (disabled || readonly || isViewed || value === text) return;
    field.markAsDirty();
    props.onModelChange?.(value);
    props.onSdChange?.(value);
  }
  if (isViewed)
    return (
      <div className="sd-input sd-input--view">
        {label && <span className="sd-input__label">{label}</span>}
        <span style={{ whiteSpace: 'pre-wrap' }}>{text || '--'}</span>
      </div>
    );
  const floating = props.labelPlacement !== 'top' && !isInline;
  return (
    <div className="sd-input sd-textarea" data-size={size} data-inline={isInline}>
      <div
        className="sd-input__field"
        data-floating={!!label && floating}
        data-raised={!!text || !!props.placeholder || props.floatLabel === 'always'}
      >
        {label && (
          <label className="sd-input__label" htmlFor={id}>
            {label}
            {required && (
              <span className="sd-input__required" aria-hidden="true">
                {' '}
                *
              </span>
            )}
          </label>
        )}
        <Input.TextArea
          ref={editor}
          id={id}
          name={field.name}
          size={inputSizes[size]}
          rows={rows}
          autoSize={props.autoHeight ?? false}
          value={text}
          disabled={disabled}
          required={required}
          readOnly={readonly}
          autoComplete="off"
          spellCheck={false}
          placeholder={props.placeholder || (floating || isInline ? label : undefined) || ''}
          variant={
            isInline
              ? 'borderless'
              : (props.appearance ?? props.form?.appearance) === 'fill'
                ? 'filled'
                : 'outlined'
          }
          classNames={{ root: 'sd-input__control', textarea: 'sd-input__editor' }}
          status={error ? 'error' : undefined}
          aria-label={props['aria-label'] || (!label ? props.placeholder || field.name : undefined)}
          aria-invalid={!!error || undefined}
          aria-busy={field.pending || undefined}
          aria-describedby={error ? id + '-error' : helperText ? id + '-hint' : undefined}
          data-autoid={props.autoId ? 'forms-textarea-' + props.autoId : undefined}
          data-value={text}
          data-disabled={String(disabled)}
          data-empty={String(!text)}
          data-invalid={String(!!field.visibleErrorMessage)}
          data-required={String(required)}
          data-maxlength={max}
          data-pattern={pattern || undefined}
          data-error-message={field.errorMessage}
          onChange={(event) => change(event.currentTarget.value)}
          onBlur={() => {
            field.markAsTouched();
            change(text.trim());
          }}
        />
        {props.suffix}
      </div>
      <div className="sd-input__details">
        {error ? (
          <>
            <span
              role="alert"
              className={hideInlineError ? 'sd-input__hidden' : 'sd-input__error'}
              id={id + '-error'}
            >
              {error}
            </span>
            {hideInlineError && (
              <Tooltip title={error}>
                <ExclamationCircleOutlined className="sd-input__error" aria-hidden="true" />
              </Tooltip>
            )}
          </>
        ) : (
          helperText && <span id={id + '-hint'}>{helperText}</span>
        )}
        {!!max && !hideInlineError && !disabled && (
          <span
            className="sd-input__counter"
            data-exceeded={exceeded}
            title={exceeded ? t('core.form.textarea.exceeded') : undefined}
          >
            {text.length}/{max}
          </span>
        )}
      </div>
    </div>
  );
}
