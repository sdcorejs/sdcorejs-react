import { InlineEditor } from '../../inline-text/src/inline-text.component.js';
import type { ChangeEvent, CompositionEvent, KeyboardEvent } from 'react';
import { FieldLabel } from '../../label/src/label.component.js';
import { useEffect, useId, useImperativeHandle, useRef, useState } from 'react';
import { Input, Tooltip, type InputRef } from 'antd';
import { GlyphCircleAlert, GlyphX } from '../../../components/icon/src/lucide.js';
import { SdOperator, type SdOperatorRef } from '../../../components/operator/index.js';
import { noData, useFieldOperator } from '../../../components/operator/src/operator-adapter.js';
import { useSdI18n } from '../../../core/index.js';
import { sdIsEmpty, sdSerializeDataValue } from '../../../utilities/data-state/index.js';
import { useFormControlState } from '../../models/src/form-control.js';
import { sdResolveInputMask, type SdInputMaskAdapter, type SdInputMaskResult } from './input-mask.js';
import { inputError, inputOptions, inputSizes, safeViewLink } from './input.adapter.js';
import type { SdInputProps, SdInputRef } from './input.model.js';

/** Single-line controlled editor with silent parent updates and an explicit null clear action. */
export function SdInput({ ref, ...options }: SdInputProps) {
  const props = inputOptions(options);
  const { t } = useSdI18n();
  const {
    model,
    type = 'text',
    label,
    size = 'md',
    maxlength,
    minlength,
    helperText,
    hideInlineError,
    autoId,
    pattern,
  } = props;
  const condition = useRef<SdOperatorRef>(null);
  const { operators: choices, operator, onOperatorChange } = props;
  const { chip, locked } = useFieldOperator(props);
  const generated = useId();
  const id = props.id || 'I' + generated;
  const automationId = autoId ? 'forms-input-' + autoId : undefined;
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
  const length = model?.length ?? 0;
  const exceeded = !!maxlength && maxlength > 0 && length > maxlength;
  // A masked editor does not mark the raw control as touched, so the end of writing is kept here.
  const [writing, setWriting] = useState(false);
  const field = useFormControlState<string>(
    {
      ...props,
      name: props.name ?? id,
      validationError: inputError(props, maskStatus, t),
      // More text does not mend a value that is too long, or a character that the mask refused.
      unfinished: writing && !exceeded && maskStatus !== 'invalid',
    },
    locked,
  );
  const { disabled, readonly, required, isViewed, isInline, visibleErrorMessage: error } = field;
  const canChoose = !props.disabled && !readonly && !isViewed;
  const editable = canChoose && !locked;
  // A parent write or a new mask owns the next value, even during an IME session.
  if (composition && (!editable || composition.model !== model || composition.adapter !== mask))
    setComposition(undefined);
  const draft = composition?.draft;
  const empty = sdIsEmpty(model);
  const viaEnter = useRef<{ value: typeof model } | undefined>(undefined);

  function emitValue(value: string | null, source: 'edit' | 'trim' = 'edit') {
    if (value === model) return;
    if (source === 'edit') {
      field.markAsDirty();
      setWriting(true);
    }
    props.onModelChange?.(value);
    props.onSdChange?.(value);
  }
  function clearValue(next: string | null, source: 'editor' | 'condition' = 'editor') {
    // A parent may supply text while locked. Only an explicit choice can clear it then.
    if (empty || !(source === 'condition' ? canChoose : editable)) return;
    setComposition(undefined);
    emitValue(next);
    // Nothing more comes, so a required field says so at once.
    setWriting(false);
    props.onCleared?.();
  }
  const clear: SdInputRef['clear'] = (event) => {
    event?.stopPropagation();
    clearValue(null);
  };
  function readInput(target: HTMLInputElement, finishing = false) {
    if (!editable) return;
    if (!mask) return emitValue(target.value);
    if (composition && !finishing) return setComposition({ ...composition, draft: target.value });
    const result = mask.parse(target.value, target.selectionStart, target.selectionEnd);
    setEdit({ adapter: mask, result });
    emitValue(result.raw);
    const editor = element();
    queueMicrotask(() => {
      if (editor && element() === editor && editor.type === 'text' && editor.value === result.display) {
        editor.setSelectionRange(result.selectionStart, result.selectionEnd);
      }
    });
  }
  function trim(source: 'enter' | 'blur') {
    const value = editable && !mask && model ? model.trim() : model;
    // Any callback in the Enter sequence can move focus before the controlled update commits.
    if (source === 'enter') viaEnter.current = { value };
    if (value !== undefined) emitValue(value, 'trim');
    return value;
  }
  function blur() {
    clearTimeout(timer.current);
    element()?.blur();
  }

  useImperativeHandle(ref, () => ({
    id,
    autoId: automationId,
    formControl: field,
    maskStatus,
    get isFocused() {
      return element()?.matches(':focus') ?? false;
    },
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

  const conditionMenu = chip ? (
    <SdOperator
      ref={condition}
      model={operator}
      operators={choices}
      disabled={props.disabled}
      readonly={readonly}
      size={size === 'sm' ? 'sm' : 'md'}
      active={!empty}
      autoId={automationId ? automationId + '-operator' : undefined}
      onModelChange={onOperatorChange}
      onChosen={(value) => {
        if (noData(value)) {
          clearValue(null, 'condition');
          queueMicrotask(() => condition.current?.focus());
          return;
        }
        queueMicrotask(() => element()?.focus());
      }}
    />
  ) : undefined;
  const placeholder = props.placeholder || (!chip && isInline ? label : undefined) || '';
  const appearance = props.appearance ?? props.form?.appearance ?? 'outline';
  const showClear = editable && props.clearable && !required && !empty;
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
    'data-autoid': automationId,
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
      if (props.onFocusForceBlur) {
        blur();
        props.onFocusForceBlur();
      }
    },
    onBlur: () => {
      setWriting(false);
      // With a mask the display editor receives blur, while the registered raw control keeps its flags.
      if (!mask) field.markAsTouched();
      const value = viaEnter.current ? viaEnter.current.value : trim('blur');
      props.onSdBlur?.(value);
    },
    onKeyUp: (event: KeyboardEvent<HTMLInputElement>) => {
      if (disabled || event.key !== 'Enter' || event.nativeEvent.isComposing || composition) return;
      try {
        const value = trim('enter');
        // Enter ends the text as well as leaving the field.
        setWriting(false);
        props.onKeyupEnter?.(value);
        if (props.blurOnEnter) blur();
      } finally {
        viaEnter.current = undefined;
      }
    },
  };
  return (
    <div className="sd-input" data-size={size} data-inline={isInline}>
      <div className="sd-input__field">
        {label && <FieldLabel id={id} label={label} required={required} />}
        {isInline ? (
          <span className="sd-input__inline">
            {conditionMenu}
            {props.prefix}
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
              props.prefix && conditionMenu ? (
                <>
                  {conditionMenu}
                  {props.prefix}
                </>
              ) : (
                props.prefix || conditionMenu
              )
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
                      clear(event);
                      element()?.focus();
                    }}
                  >
                    <GlyphX aria-hidden="true" />
                  </button>
                )}
                {error && hideInlineError && (
                  <Tooltip title={error}>
                    <span className="sd-input__error" aria-hidden="true">
                      <GlyphCircleAlert />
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
