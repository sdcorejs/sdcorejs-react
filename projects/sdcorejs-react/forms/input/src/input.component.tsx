import { InlineEditor } from '../../inline-text/src/inline-text.component.js';
import type { ChangeEvent, CompositionEvent, KeyboardEvent } from 'react';
import { FieldLabel } from '../../label/src/label.component.js';
import { useEffect, useId, useImperativeHandle, useRef, useState } from 'react';
import { Input, Tooltip, type InputRef } from 'antd';
import { CloseOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import { SdOperator, type SdOperatorRef } from '../../../components/operator/index.js';
import { noData } from '../../../components/operator/src/operator-adapter.js';
import { useSdI18n } from '../../../core/index.js';
import { sdIsEmpty, sdSerializeDataValue } from '../../../utilities/data-state/index.js';
import { useSdFormControl } from '../../models/index.js';
import { sdResolveInputMask, type SdInputMaskAdapter, type SdInputMaskResult } from './input-mask.js';
import { inputError, inputSizes, safeViewLink } from './input.adapter.js';
import type { SdInputProps } from './input.model.js';

/** Single-line controlled editor with silent parent updates and an explicit null clear action. */
export function SdInput({ ref, ...props }: SdInputProps) {
  const { t } = useSdI18n();
  const {
    model,
    type = 'text',
    label,
    labelPlacement = 'float',
    size = 'md',
    maxlength,
    minlength,
    helperText,
    hideInlineError,
    autoId,
    pattern,
  } = props;
  const condition = useRef<SdOperatorRef>(null);
  const choices = props.operators;
  const single = choices?.length === 1 ? choices[0] : undefined;
  const chip = !!choices && choices.length > 1;
  const locked = !!choices?.length && noData(single ?? props.operator);
  const lastSync = useRef<typeof single>(undefined);
  const { operator, onOperatorChange } = props;
  useEffect(() => {
    if (!single || single === operator || !onOperatorChange) {
      lastSync.current = undefined;
      return;
    }
    if (lastSync.current === single) return;
    lastSync.current = single;
    onOperatorChange(single);
  }, [single, operator, onOperatorChange]);
  const generated = useId();
  const id = props.id || 'I' + generated;
  const input = useRef<InputRef>(null);
  const inline = useRef<HTMLInputElement>(null);
  const element = () => inline.current ?? input.current?.input;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const [composition, setComposition] = useState<{
    adapter: SdInputMaskAdapter;
    model: typeof model;
    draft?: string;
  }>();
  const mask = sdResolveInputMask(props.mask);
  const [edit, setEdit] = useState<{ adapter: SdInputMaskAdapter; result: SdInputMaskResult }>();
  // Parsing can reject a character even if formatting the accepted raw text would look valid.
  // Retain the parse result through the controlled update, expiring it on any different model.
  if (edit && (edit.adapter !== mask || edit.result.raw !== model)) setEdit(undefined);
  const formatted = edit?.result ?? mask?.format(model);
  const display = formatted?.display ?? model ?? '';
  const maskStatus = formatted?.status ?? 'empty';
  const field = useSdFormControl<string>({
    ...props,
    disabled: props.disabled || locked,
    name: props.name ?? id,
    validationError: inputError(props, maskStatus, t),
  });
  const { disabled, readonly, required, isViewed, isInline, visibleErrorMessage: error } = field;
  const editable = !disabled && !readonly && !isViewed;
  // A parent write or a new mask owns the next value, even during an IME session.
  if (composition && (!editable || composition.model !== model || composition.adapter !== mask))
    setComposition(undefined);
  const draft = composition?.draft;
  const empty = sdIsEmpty(model);
  const length = model?.length ?? 0;
  const exceeded = !!maxlength && maxlength > 0 && length > maxlength;
  const viaEnter = useRef<{ value: typeof model } | undefined>(undefined);

  function change(value: string | null) {
    if (!editable || value === model) return;
    field.markAsDirty();
    props.onModelChange?.(value);
    props.onSdChange?.(value);
  }
  function clearValue(next: string | null) {
    if (!editable || empty) return;
    setComposition(undefined);
    change(next);
    props.onCleared?.();
  }
  const clear = () => clearValue(null);
  function readInput(target: HTMLInputElement, finishing = false) {
    if (!editable) return;
    if (!mask) return change(target.value);
    if (composition && !finishing) return setComposition({ ...composition, draft: target.value });
    const result = mask.parse(target.value, target.selectionStart, target.selectionEnd);
    setEdit({ adapter: mask, result });
    change(result.raw);
    const editor = element();
    queueMicrotask(() => {
      if (editor && element() === editor && editor.type === 'text' && editor.value === result.display) {
        editor.setSelectionRange(result.selectionStart, result.selectionEnd);
      }
    });
  }
  function trim() {
    if (!editable || mask || !model) return model;
    const value = model.trim();
    change(value);
    return value;
  }
  function blur() {
    clearTimeout(timer.current);
    element()?.blur();
  }

  useImperativeHandle(ref, () => ({
    formControl: field,
    maskStatus,
    clear,
    blur,
    reValidate: field.reValidate,
    focus() {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => element()?.focus(), 100);
    },
    enterInlineEdit() {
      if (isInline) element()?.focus();
    },
    getCurrentLength: () => length,
    isMaxlengthExceeded: () => exceeded,
  }));

  if (isViewed) {
    const href = safeViewLink(props.hyperlink);
    const text = type === 'password' && display ? '••••' : display || '--';
    return (
      <div className="sd-input sd-input--view">
        {props.renderLabel
          ? props.renderLabel(label)
          : label && <span className="sd-input__label">{label}</span>}
        {props.renderView ? (
          props.renderView(model, display)
        ) : href ? (
          <a href={href}>{text}</a>
        ) : (
          <span>{text}</span>
        )}
      </div>
    );
  }

  const floating = labelPlacement === 'float' && !isInline;
  const placeholder = props.placeholder || (!chip && (floating || isInline) ? label : undefined) || '';
  const appearance = props.appearance ?? props.form?.appearance ?? 'outline';
  const showClear = editable && !!props.clearable && !required && !empty;
  const clearText = t('core.form.select.clear');
  const describedBy = error ? id + '-error' : helperText ? id + '-hint' : undefined;
  const bindings = {
    id: id,
    name: field.name,
    'aria-label': props['aria-label'] || (!label ? placeholder || field.name : undefined),
    'aria-describedby': describedBy,
    'aria-invalid': error ? true : undefined,
    'aria-busy': field.pending || undefined,
    value: draft ?? display,
    placeholder: placeholder,
    type: mask ? ('text' as const) : type,
    inputMode: mask?.inputMode ?? props.inputmode ?? undefined,
    autoComplete: props.autocomplete || 'off',
    autoCorrect: 'off',
    step: 1,
    readOnly: readonly,
    disabled: disabled,
    required: required,
    maxLength: mask?.maxDisplayLength,
    'data-autoid': isInline ? (autoId ?? undefined) : autoId ? 'forms-input-' + autoId : undefined,
    'data-disabled': String(disabled),
    'data-required': String(required),
    'data-empty': String(empty),
    'data-invalid': String(!!error),
    'data-value': type === 'password' ? undefined : sdSerializeDataValue(model),
    'data-maxlength': maxlength == null ? undefined : String(maxlength),
    'data-minlength': minlength == null ? undefined : String(minlength),
    'data-pattern': pattern || undefined,
    'data-error-message': field.errorMessage,
    onChange: (event: ChangeEvent<HTMLInputElement>) => readInput(event.currentTarget),
    onCompositionStart: () => {
      if (mask && editable) setComposition({ adapter: mask, model });
    },
    onCompositionEnd: (event: CompositionEvent<HTMLInputElement>) => {
      if (!composition) return;
      setComposition(undefined);
      readInput(event.currentTarget, true);
    },
    onFocus: () => {
      if (disabled) return;
      props.onSdFocus?.();
      if (props.onSdFocusForceBlur) {
        blur();
        props.onSdFocusForceBlur();
      }
    },
    onBlur: () => {
      field.markAsTouched();
      const value = viaEnter.current ? viaEnter.current.value : trim();
      props.onSdBlur?.(value);
    },
    onKeyUp: (event: KeyboardEvent<HTMLInputElement>) => {
      if (disabled || event.key !== 'Enter' || event.nativeEvent.isComposing || composition) return;
      const value = trim();
      props.onKeyupEnter?.(value);
      if (props.blurOnEnter) {
        // The nested blur runs before the parent has committed the trimmed value.
        viaEnter.current = { value };
        try {
          blur();
        } finally {
          viaEnter.current = undefined;
        }
      }
    },
  };
  return (
    <div className="sd-input" data-size={size} data-inline={isInline}>
      <div
        className="sd-input__field"
        data-floating={floating && !!label}
        data-raised={chip || !!display || !!draft || props.floatLabel === 'always' || !!props.placeholder}
      >
        {label && (
          <FieldLabel
            id={id}
            label={label}
            required={required}
            top={!isInline && props.labelPlacement === 'top'}
          />
        )}
        {isInline ? (
          <span className="sd-input__inline">
            <InlineEditor
              editor={{ ...bindings, ref: inline }}
              state={field.invalid ? 'error' : 'auto'}
              clearable={showClear}
              clear={() => {
                clearValue('');
                inline.current?.focus();
              }}
            />
            {props.suffix}
          </span>
        ) : (
          <Input
            prefix={
              chip ? (
                <SdOperator
                  ref={condition}
                  model={operator}
                  operators={choices}
                  disabled={props.disabled}
                  readonly={readonly}
                  size={size === 'sm' ? 'sm' : 'md'}
                  active={!empty}
                  autoId={autoId ? autoId + '-operator' : undefined}
                  onModelChange={onOperatorChange}
                  onChosen={(value) => {
                    if (noData(value)) {
                      clear();
                      queueMicrotask(() => condition.current?.focus());
                      return;
                    }
                    queueMicrotask(() => element()?.focus());
                  }}
                />
              ) : undefined
            }
            ref={input}
            {...bindings}
            classNames={{ input: 'sd-input__editor', root: 'sd-input__control' }}
            size={inputSizes[size]}
            variant={appearance === 'fill' ? 'filled' : 'outlined'}
            status={error ? 'error' : undefined}
            suffix={
              <>
                {showClear && (
                  <button
                    type="button"
                    className="sd-input__clear"
                    aria-label={clearText}
                    title={clearText}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={(event) => {
                      event.stopPropagation();
                      clear();
                      element()?.focus();
                    }}
                  >
                    <CloseOutlined aria-hidden="true" />
                  </button>
                )}
                {error && hideInlineError && (
                  <Tooltip title={error}>
                    <span className="sd-input__error" aria-hidden="true">
                      <ExclamationCircleOutlined />
                    </span>
                  </Tooltip>
                )}
                {props.suffix}
              </>
            }
          />
        )}
      </div>
      <div className="sd-input__details">
        {error ? (
          <span
            role="alert"
            className={hideInlineError ? 'sd-input__hidden' : 'sd-input__error'}
            id={id + '-error'}
          >
            {error}
          </span>
        ) : (
          helperText && <span id={id + '-hint'}>{helperText}</span>
        )}
        {!!maxlength && maxlength > 0 && !disabled && !hideInlineError && (
          <span
            className="sd-input__counter"
            data-exceeded={exceeded}
            title={exceeded ? t('core.form.input.exceeded') : undefined}
          >
            {length}/{maxlength}
          </span>
        )}
      </div>
    </div>
  );
}
