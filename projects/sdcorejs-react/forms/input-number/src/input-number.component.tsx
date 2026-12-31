import { FieldLabel } from '../../label/src/label.component.js';
import { useId, useEffect, useRef, useState, useImperativeHandle } from 'react';
import { Input, Tooltip, type InputRef } from 'antd';
import { GlyphCircleAlert, GlyphX } from '../../../components/icon/src/lucide.js';
import { useSdCore } from '../../../core/index.js';
import { SdOperator, type SdOperatorRef } from '../../../components/operator/index.js';
import { noData, useFieldOperator } from '../../../components/operator/src/operator-adapter.js';
import { useFormControlState } from '../../models/src/form-control.js';
import { inputFlags, inputSizes, safeViewLink } from '../../input/src/input.adapter.js';
import { numberAdapter, type NumberEdit } from './number.adapter.js';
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
    /** The characters typed so far. A separator can turn from decimals into groups with the next digit. */
    raw: string;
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
  const display = draft?.display ?? adapter.format(model);
  const raw = draft?.raw ?? adapter.ungroup(display);
  function keepDraft(text: string, value: typeof model, typed: string, original?: string) {
    setDraft({ display: text, value, format, precision, type, raw: typed, beforeComposition: original });
  }
  function emitValue(next: number | null, source: 'editor' | 'condition' = 'editor') {
    if (Object.is(model ?? null, next)) return;
    // A filter change clears the numeric value but preserves its previous dirty state in v19.
    if (source === 'editor') field.markAsDirty();
    props.onModelChange?.(next);
    props.onSdChange?.(next);
  }
  /** Shows an edit, reports its number and puts the caret in front of `after`. */
  function accept(next: NumberEdit, after: string) {
    keepDraft(next.display, next.value, next.raw);
    emitValue(next.value);
    // From the end: groups and a leading 0 only come before the part that was not edited.
    let left = adapter.ungroup(after).length - next.cut;
    let caret = next.display.length;
    while (caret > 0 && left > 0) if (next.display[--caret] !== thousandsSeparator) left--;
    // In front of a separator, so Backspace takes the digit that was just typed.
    if (next.display[caret - 1] === thousandsSeparator) caret--;
    queueMicrotask(() => {
      const node = input.current?.input;
      if (node?.value === next.display) node.setSelectionRange(caret, caret);
    });
  }
  function read(text: string, end: number | null, shown = display) {
    if (!editable) return;
    if (text === '-' && type !== 'positive') {
      keepDraft(text, model, text);
      return;
    }
    if (!text) {
      setDraft(undefined);
      emitValue(null);
      return;
    }
    const next = adapter.change({ shown, raw }, text);
    if (next) accept(next, text.slice(end ?? text.length));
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
  return (
    <div className="sd-input sd-input-number" data-inline={isInline} data-size={size}>
      <div className="sd-input__field">
        {label && <FieldLabel id={id} label={label} required={required} />}
        <Input
          id={id}
          ref={input}
          name={field.name}
          value={display}
          placeholder={props.placeholder || (!chip && isInline ? label : undefined) || ''}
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
            if (composing) keepDraft(currentTarget.value, model, raw, beforeComposition);
            // A parent replacement can retire the draft before the IME finishes.
            else if (!('isComposing' in nativeEvent && nativeEvent.isComposing))
              read(currentTarget.value, currentTarget.selectionStart);
          }}
          onCompositionStart={() => {
            if (editable && !composing) keepDraft(display, model, raw, display);
          }}
          onCompositionEnd={({ currentTarget, data }) => {
            if (!composing) return;
            // Keep trailing zeroes and an unfinished separator if the composed edit is rejected.
            keepDraft(beforeComposition, model, raw);
            if (data && !adapter.acceptsComposed(data)) return;
            read(currentTarget.value, currentTarget.selectionStart, beforeComposition);
          }}
          onKeyDown={(event) => {
            if (!editable || composing || event.nativeEvent.isComposing || event.keyCode === 229) return;
            // Ctrl and Cmd are shortcuts, but AltGr also reports Ctrl and types a character.
            if ((event.ctrlKey || event.metaKey) && !event.getModifierState('AltGraph')) return;
            // Every other key has a longer name. An emoji is one character of two code units.
            if ([...event.key].length !== 1) return;
            const { value, selectionStart, selectionEnd } = event.currentTarget;
            const start = selectionStart ?? value.length;
            const end = selectionEnd ?? start;
            const before = value.slice(0, start);
            const after = value.slice(end);
            // The system decides whether this key is a point or a comma, but it always means the decimal separator.
            const keypad = event.code === 'NumpadDecimal';
            const added = keypad ? decimalSeparator : event.key;
            if (type !== 'positive' && before + added + after === '-') return;
            const next =
              keypad && (before + after).includes(decimalSeparator)
                ? undefined
                : adapter.insert({ shown: display, raw }, before, added, after);
            // Nothing to see yet, such as a decimal beyond the precision. The next key may need it.
            const same = next && start === end && next.display === value;
            if (next && !same && added === event.key) return;
            event.preventDefault();
            if (same) keepDraft(value, model, next.raw);
            else if (next) accept(next, after);
          }}
          onPaste={(event) => {
            event.preventDefault();
            if (!editable || composing) return;
            const { selectionStart, selectionEnd, value } = event.currentTarget;
            const after = value.slice(selectionEnd ?? value.length);
            const next = adapter.paste(
              value.slice(0, selectionStart ?? value.length),
              event.clipboardData.getData('text'),
              after,
            );
            if (next) accept(next, after);
          }}
          onFocus={() => {
            if (!disabled) {
              props.onSdFocus?.();
              if (props.onFocusForceBlur) {
                blur();
                props.onFocusForceBlur();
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
                  <GlyphX aria-hidden="true" />
                </button>
              )}
              {error && props.hideInlineError && (
                <Tooltip title={error}>
                  <GlyphCircleAlert className="sd-input__error" aria-hidden="true" />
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
