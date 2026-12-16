import { FieldLabel } from '../../label/src/label.component.js';
import { useId, useEffect, useRef, useState, useImperativeHandle } from 'react';
import { Input, Tooltip, type InputRef } from 'antd';
import { CloseOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import { useSdCore } from '../../../core/index.js';
import { SdOperator, type SdOperatorRef } from '../../../components/operator/index.js';
import { noData, useFieldOperator } from '../../../components/operator/src/operator-adapter.js';
import { useFormControlState } from '../../models/src/form-control.js';
import { inputFlags, inputSizes, safeViewLink } from '../../input/src/input.adapter.js';
import { numberAdapter } from './number.adapter.js';
import type { SdInputNumberProps } from './input-number.types.js';

/** Number editor with localized grouping, sign constraints and paste-aware precision. */
export function SdInputNumber({ ref, ...options }: SdInputNumberProps) {
  const props = { ...options, ...inputFlags(options) };
  const { chip, locked } = useFieldOperator(props);
  const condition = useRef<SdOperatorRef>(null);
  const automationId = props.autoId ? 'forms-input-number-' + props.autoId : undefined;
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
  const field = useFormControlState<number>(
    {
      ...props,
      name: props.name ?? id,
      validationError,
      requiredMessage: t('core.form.input-number.required'),
    },
    locked,
  );
  const { isInline, isViewed, required, disabled, readonly } = field;
  const error = field.touched && field.errorMessage;
  const canChoose = !props.disabled && !readonly && !isViewed;
  const editable = canChoose && !locked;
  const input = useRef<InputRef>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (disabled || isViewed) clearTimeout(timer.current);
  }, [disabled, isViewed]);
  const { type, precision = 3 } = props;
  const [draft, setDraft] = useState<{
    display: string;
    value: typeof model;
    format: typeof format;
    precision: number;
    type: typeof type;
    beforeComposition?: string;
  }>();
  if (
    draft &&
    (!editable ||
      !Object.is(draft.value, model) ||
      draft.format !== format ||
      !Object.is(draft.precision, precision) ||
      draft.type !== type)
  )
    setDraft(undefined);
  const beforeComposition = draft?.beforeComposition;
  const composing = beforeComposition !== undefined;
  function keepDraft(text: string, value: typeof model, original?: string) {
    setDraft({ display: text, value, format, precision, type, beforeComposition: original });
  }
  const display = draft?.display ?? adapter.format(model);
  function emitValue(next: number | null, source: 'editor' | 'condition' = 'editor') {
    if (Object.is(model ?? null, next)) return;
    // A filter change clears the numeric value but preserves its previous dirty state in v19.
    if (source === 'editor') field.markAsDirty();
    props.onModelChange?.(next);
    props.onSdChange?.(next);
  }
  function read(text: string, end: number | null, paste = false) {
    if (!editable) return;
    if (!paste && text === '-' && type !== 'positive') {
      keepDraft(text, model);
      return;
    }
    if (!text) {
      setDraft(undefined);
      emitValue(null);
      return;
    }
    const next = adapter.parse(text, paste);
    if (!next) return;
    keepDraft(next.display, next.value);
    emitValue(next.value);
    let left = adapter.ungroup(text.slice(0, end ?? text.length)).length;
    let caret = 0;
    while (caret < next.display.length && left > 0) if (next.display[caret++] !== thousandsSeparator) left--;
    queueMicrotask(() => {
      const node = input.current?.input;
      if (node?.value === next.display) node.setSelectionRange(caret, caret);
    });
  }
  function clearValue(source: 'editor' | 'condition') {
    setDraft(undefined);
    if (model == null) return;
    emitValue(null, source);
    props.onCleared?.();
  }
  function clear(event?: Pick<Event, 'stopPropagation'>) {
    event?.stopPropagation();
    if (!editable || model == null) return;
    clearValue('editor');
    input.current?.focus();
  }
  function blur() {
    clearTimeout(timer.current);
    input.current?.blur();
  }
  useImperativeHandle(ref, () => ({
    id,
    autoId: automationId,
    isViewed,
    isInline,
    get isFocused() {
      return input.current?.input?.matches(':focus') ?? false;
    },
    regexPattern: adapter.regexPattern,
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
        {props.renderLabel
          ? props.renderLabel(label)
          : label && <span className="sd-input__label">{label}</span>}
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
        data-raised={chip || !!display || !!props.placeholder || props.floatLabel === 'always'}
      >
        {label && (
          <FieldLabel
            id={id}
            label={label}
            required={required}
            top={!isInline && props.labelPlacement === 'top'}
          />
        )}
        <Input
          id={id}
          ref={input}
          name={field.name}
          value={display}
          placeholder={props.placeholder || (!chip && (floating || isInline) ? label : undefined) || ''}
          prefix={
            chip ? (
              <SdOperator
                ref={condition}
                model={props.operator}
                operators={props.operators}
                active={model != null}
                size={size === 'sm' ? 'sm' : 'md'}
                disabled={props.disabled}
                readonly={readonly}
                autoId={automationId ? automationId + '-operator' : undefined}
                onModelChange={props.onOperatorChange}
                onChosen={(value) => {
                  if (!canChoose) return;
                  if (noData(value)) {
                    clearValue('condition');
                    queueMicrotask(() => condition.current?.focus());
                  } else queueMicrotask(() => input.current?.focus());
                }}
              />
            ) : undefined
          }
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
          data-autoid={automationId}
          data-empty={String(model == null)}
          data-value={model ?? ''}
          data-disabled={String(disabled)}
          data-required={String(required)}
          data-invalid={String(!!field.visibleErrorMessage)}
          data-error-message={field.errorMessage}
          onChange={({ currentTarget, nativeEvent }) => {
            if (composing) keepDraft(currentTarget.value, model, beforeComposition);
            // A parent replacement can retire the draft before the IME finishes.
            else if (!('isComposing' in nativeEvent && nativeEvent.isComposing))
              read(currentTarget.value, currentTarget.selectionStart);
          }}
          onCompositionStart={() => {
            if (editable && !composing) keepDraft(display, model, display);
          }}
          onCompositionEnd={({ currentTarget, data }) => {
            if (!composing) return;
            // Keep trailing zeroes and an unfinished separator if the composed edit is rejected.
            keepDraft(beforeComposition, model);
            if (data && !adapter.acceptsDisplay(data)) return;
            read(currentTarget.value, currentTarget.selectionStart);
          }}
          onKeyDown={(event) => {
            if (
              !editable ||
              composing ||
              event.nativeEvent.isComposing ||
              event.ctrlKey ||
              event.metaKey ||
              event.altKey ||
              event.key.length !== 1
            )
              return;
            if (!adapter.permitsKey(event.currentTarget, event.key)) event.preventDefault();
          }}
          onPaste={(event) => {
            event.preventDefault();
            if (!editable || composing) return;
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
            if (event.key !== 'Enter' || disabled || composing || event.nativeEvent.isComposing) return;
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
