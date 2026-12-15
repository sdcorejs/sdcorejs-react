import {
  useEffect,
  useId,
  useMemo,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
  type ReactNode,
} from 'react';
import { CalendarOutlined, CloseOutlined } from '@ant-design/icons';
import { Input, type InputRef } from 'antd';
import type { Operator, Size } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../core/index.js';
import { useSdDateTime, type SdDateTimeService } from '../../../services/date-time/index.js';
import { SdOperator, type SdOperatorRef } from '../../../components/operator/index.js';
import { noData } from '../../../components/operator/src/operator-adapter.js';
import { SdModal, type SdModalRef } from '../../../components/modal/index.js';
import { SdButton } from '../../../components/button/index.js';
import { sdSerializeDataValue } from '../../../utilities/data-state/index.js';
import { FieldLabel } from '../../label/src/label.component.js';
import {
  useSdFormControl,
  type SdFormControl,
  type SdFormControlOptions,
  type ISdFormConfiguration,
  type SdLabelPlacement,
  type SdTemporalValueTransform,
} from '../../models/index.js';
import { inputSizes, safeViewLink } from '../../input/src/input.adapter.js';
import {
  formatDateInput,
  parseDateInput,
  getCaretPosition,
  DATE_DISPLAY_PATTERN,
  dateControlsEqual,
} from './date-input.util.js';
import { asDay, boundary, display, serializeDay, type SdDateModelValue } from './date-adapter.js';

export interface SdDateProps
  extends
    ISdFormConfiguration,
    Omit<SdFormControlOptions<SdDateModelValue>, 'empty' | 'requiredMessage' | 'validationError'> {
  ref?: Ref<SdDateRef>;
  id?: string;
  autoId?: string | null;
  label?: string;
  size?: Size;
  helperText?: string;
  placeholder?: string;
  clearable?: boolean;
  min?: SdDateModelValue;
  minDate?: SdDateModelValue;
  max?: SdDateModelValue;
  maxDate?: SdDateModelValue;
  dateFilter?: ((day: Date) => boolean) | null;
  transform?: SdTemporalValueTransform;
  labelPlacement?: SdLabelPlacement;
  floatLabel?: 'auto' | 'always';
  hideInlineError?: boolean;
  hyperlink?: string | null;
  renderView?: (value: SdDateModelValue, text: string) => ReactNode;
  'aria-label'?: string;
  operator?: Operator;
  operators?: readonly Operator[];
  onOperatorChange?: (value: Operator | undefined) => void;
  onModelChange?: (value: string | null) => void;
  onSdChange?: (value: string | null) => void;
  onSdFocus?: () => void;
}
export interface SdDateRef {
  readonly formControl: SdFormControl<SdDateModelValue>;
  focus(): void;
  focusInputElement(): void;
  open(): void;
  blur(): void;
  clear(): void;
}
type Draft = { base: string; text: string; final: boolean; rejected: boolean; malformed?: boolean };

// The form registry and asynchronous validator share this Date until the parent model changes.
function useModelDay(value: SdDateModelValue, dates: SdDateTimeService) {
  return useMemo(() => asDay(value, dates), [value, dates]);
}

/** A calendar day editor. Partial edits never replace the last committed model. */
export function SdDate({ ref, ...props }: SdDateProps) {
  const {
    label,
    helperText,
    model,
    transform,
    operator,
    operators,
    onOperatorChange,
    dateFilter,
    autoId,
    size = 'md',
  } = props;
  const { t, locale } = useSdI18n();
  const dates = useSdDateTime();
  const generated = useId();
  const id = props.id || 'D' + generated;
  const input = useRef<InputRef>(null);
  const modal = useRef<SdModalRef>(null);
  const menu = useRef<SdOperatorRef>(null);
  const [selected, select] = useState('');
  const [draft, edit] = useState<Draft>();
  const single = operators?.length === 1 ? operators[0] : undefined;
  const chip = operators && operators.length > 1;
  const locked = !!operators?.length && noData(single ?? operator);
  const sync = useRef<Operator | undefined>(undefined);
  useEffect(() => {
    if (!single || single === operator || !onOperatorChange) {
      sync.current = undefined;
      return;
    }
    if (sync.current === single) return;
    sync.current = single;
    onOperatorChange(single);
  }, [single, operator, onOperatorChange]);
  const day = useModelDay(model, dates);
  const base = display(day);
  const min = boundary(props.min ?? props.minDate, dates);
  const max = boundary(props.max ?? props.maxDate, dates);
  const blocked = (d: Date | null) => !!(d && dateFilter && !dateFilter(new Date(d)));
  const expired = draft && (draft.base !== base || (draft.rejected && !blocked(parseDateInput(draft.text))));
  if (expired) edit(undefined);
  const current = expired ? undefined : draft;
  const text = current?.text ?? base;
  const parsed = parseDateInput(text);
  function constraint(value: Date | null) {
    if (!value) return;
    if (blocked(value)) return t('core.form.date.unavailable-date');
    if (min && value < min) return t('core.form.date.min-date', { date: min.toLocaleDateString(locale) });
    if (max && value > max) return t('core.form.date.max-date', { date: max.toLocaleDateString(locale) });
  }
  const issue =
    text && !parsed
      ? DATE_DISPLAY_PATTERN.test(text)
        ? t('core.form.date.invalid-date')
        : current?.final || current?.malformed
          ? t('core.form.date.invalid-format')
          : undefined
      : constraint(parsed);
  const field = useSdFormControl<SdDateModelValue>({
    ...props,
    name: props.name ?? id,
    disabled: props.disabled || locked,
    model: transform || dates.timeZone !== 'local' ? model : day,
    empty: !day && !text,
    requiredMessage: t('core.form.date.required'),
    validationError: issue,
  });
  const { required, isInline, isViewed, readonly, disabled, visibleErrorMessage: error } = field;
  const editable = !disabled && !readonly && !isViewed;
  function commit(next: Date | null) {
    if (!editable) return;
    edit(undefined);
    const wire = serializeDay(next, dates, transform);
    if (transform ? wire === (model ?? null) : dateControlsEqual(next, day)) return;
    field.markAsDirty();
    props.onModelChange?.(wire);
    props.onSdChange?.(wire);
  }
  function type(raw: string, start: number, insert: boolean) {
    if (!editable) return;
    field.markAsDirty();
    const value = formatDateInput(raw, insert);
    const parsedDay = parseDateInput(value);
    const rejected = blocked(parsedDay);
    if (parsedDay && !rejected) commit(parsedDay);
    else edit({ base, text: value, final: false, rejected, malformed: /[^\d/]/.test(raw) });
    const pos = getCaretPosition(raw, start, value, insert);
    queueMicrotask(() => {
      const el = input.current?.input;
      if (el?.value === value && el === el.ownerDocument.activeElement) el.setSelectionRange(pos, pos);
    });
  }
  function finish() {
    if (!editable) return;
    field.markAsTouched();
    if (!text) commit(null);
    else if (current) edit({ ...current, final: true });
  }
  function clear() {
    if (!editable) return;
    field.markAsTouched();
    commit(null);
  }
  function open() {
    if (!editable) return;
    select(display(day ?? dates.today(), 'yyyy-MM-dd'));
    modal.current?.open();
  }
  useImperativeHandle(ref, () => ({
    formControl: field,
    open,
    clear,
    blur: () => input.current?.blur(),
    focusInputElement: () => input.current?.focus(),
    focus() {
      input.current?.focus();
      open();
    },
  }));
  const hint = error ? id + '-error' : helperText ? id + '-hint' : undefined;
  const name = props['aria-label'] || label || props.placeholder || field.name;
  const link = safeViewLink(props.hyperlink);
  if (isViewed) {
    const rendered = props.renderView ? props.renderView(model, base) : base || '--';
    return (
      <div className="sd-input sd-date">
        {label && <span className="sd-input__label">{label}</span>}
        {link ? <a href={link}>{rendered}</a> : <span>{rendered}</span>}
      </div>
    );
  }
  const pickerDay = asDay(selected, dates);
  const pickerError = constraint(pickerDay);
  const floating = props.labelPlacement !== 'top' && !isInline;
  const pickerTitle = t('core.form.date.open-picker');
  const auto = autoId ? 'forms-date-' + autoId : undefined;
  return (
    <div className="sd-input sd-date" data-size={size} data-inline={isInline}>
      <div
        className="sd-input__field"
        data-floating={floating && !!label}
        data-raised={!!text || !!props.placeholder || props.floatLabel === 'always' || !!chip}
      >
        {label && <FieldLabel label={label} id={id} required={required} top={!isInline && !floating} />}
        <Input
          ref={input}
          id={id}
          name={field.name}
          value={text}
          autoComplete="off"
          inputMode="numeric"
          required={required}
          disabled={disabled}
          readOnly={readonly}
          size={inputSizes[size]}
          classNames={{ input: 'sd-input__editor', root: 'sd-input__control' }}
          variant={
            isInline
              ? 'borderless'
              : (props.appearance ?? props.form?.appearance) === 'fill'
                ? 'filled'
                : 'outlined'
          }
          placeholder={props.placeholder || 'dd/MM/yyyy'}
          status={error ? 'error' : undefined}
          aria-label={props['aria-label'] || (!label ? name : undefined)}
          aria-invalid={!!error}
          aria-describedby={hint}
          aria-busy={field.pending || undefined}
          data-autoid={auto}
          data-disabled={disabled}
          data-invalid={field.invalid}
          data-empty={!day}
          data-value={sdSerializeDataValue(field.value)}
          data-required={required}
          data-error-message={error}
          onFocus={props.onSdFocus}
          onBlur={finish}
          onChange={(event) =>
            type(
              event.target.value,
              event.target.selectionStart ?? event.target.value.length,
              !(event.nativeEvent as InputEvent).inputType?.startsWith('delete'),
            )
          }
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Enter') {
              event.preventDefault();
              finish();
            }
            if (event.key === 'ArrowDown' && event.altKey) {
              event.preventDefault();
              open();
            }
          }}
          prefix={
            chip ? (
              <SdOperator
                ref={menu}
                model={operator}
                operators={operators}
                disabled={props.disabled}
                readonly={readonly}
                size={size === 'sm' ? 'sm' : 'md'}
                active={!!day}
                onModelChange={onOperatorChange}
                onChosen={(op) => {
                  if (noData(op)) {
                    clear();
                    queueMicrotask(() => menu.current?.focus());
                  } else queueMicrotask(() => input.current?.focus());
                }}
              />
            ) : undefined
          }
          suffix={
            <>
              {editable && props.clearable && !required && (!!day || !!text) && (
                <button
                  type="button"
                  className="sd-input__clear"
                  aria-label={t('core.form.select.clear')}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    clear();
                    input.current?.focus();
                  }}
                >
                  <CloseOutlined aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                disabled={!editable}
                className="sd-input__clear"
                aria-label={pickerTitle}
                aria-haspopup="dialog"
                onClick={open}
              >
                <CalendarOutlined aria-hidden="true" />
              </button>
            </>
          }
        />
      </div>
      {(error || helperText) && (
        <div className="sd-input__details">
          <span
            role={error ? 'alert' : undefined}
            className={error ? (props.hideInlineError ? 'sd-input__hidden' : 'sd-input__error') : undefined}
            id={hint}
          >
            {error || helperText}
          </span>
        </div>
      )}
      {editable && (
        <SdModal
          ref={modal}
          title={pickerTitle + ' · ' + name}
          enableBackdropClose
          width="360px"
          onSdClosed={() => input.current?.focus()}
        >
          <div className="sd-date__picker">
            <input
              type="date"
              aria-label={name}
              value={selected}
              min={display(min, 'yyyy-MM-dd')}
              max={display(max, 'yyyy-MM-dd')}
              aria-invalid={!!pickerError}
              onChange={(e) => select(e.target.value)}
            />
            <SdButton
              title={t('core.confirm.title')}
              type="fill"
              color="primary"
              disabled={!pickerDay || !!pickerError}
              onClick={() => {
                if (pickerDay && !pickerError) {
                  field.markAsTouched();
                  commit(pickerDay);
                  modal.current?.forceClose();
                }
              }}
            />
            {pickerError && (
              <span className="sd-input__error" role="alert">
                {pickerError}
              </span>
            )}
          </div>
        </SdModal>
      )}
    </div>
  );
}
