import { useId, useMemo, useImperativeHandle, useRef, useState, type Ref, type ReactNode } from 'react';
import { useFormControlState } from '../../models/src/form-control.js';
import type { FieldFlag } from '../../models/src/field-flag.js';
import { calendarFlags, CalendarField } from './calendar-field.js';
import type { InputRef } from 'antd';
import type { Operator, Size } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../core/index.js';
import { useSdDateTime, type SdDateTimeService } from '../../../services/date-time/index.js';
import { SdOperator, type SdOperatorRef } from '../../../components/operator/index.js';
import { noData, useFieldOperator } from '../../../components/operator/src/operator-adapter.js';
import { CalendarPanel } from './calendar-panel.js';
import { MonthGrid } from './month-grid.js';
import { clampDate } from './calendar-period.js';
import {
  type SdFormControl,
  type SdFormControlOptions,
  type ISdFormConfiguration,
  type SdLabelPlacement,
  type SdTemporalValueTransform,
} from '../../models/index.js';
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
    Omit<
      SdFormControlOptions<SdDateModelValue>,
      'empty' | 'requiredMessage' | 'validationError' | 'disabled' | 'required'
    > {
  ref?: Ref<SdDateRef>;
  id?: string;
  autoId?: string | null;
  label?: string;
  size?: Size;
  helperText?: string;
  placeholder?: string;
  disabled?: FieldFlag;
  required?: FieldFlag;
  clearable?: FieldFlag;
  min?: SdDateModelValue;
  minDate?: SdDateModelValue;
  max?: SdDateModelValue;
  maxDate?: SdDateModelValue;
  dateFilter?: ((day: Date) => boolean) | null;
  transform?: SdTemporalValueTransform;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  labelPlacement?: SdLabelPlacement;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  floatLabel?: 'auto' | 'always';
  hideInlineError?: FieldFlag;
  hyperlink?: string | null;
  /** Replace the top, static or inline label. Keep a plain label for the calendar name. */
  renderLabel?: (label: string | undefined) => ReactNode;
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
  readonly isOpen: boolean;
  readonly inputId: string;
  readonly panelId: string;
  close(returnFocus?: boolean): void;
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
export function SdDate({ ref, ...options }: SdDateProps) {
  const props = { ...options, ...calendarFlags(options) };
  const { model, transform, operator, operators, onOperatorChange, dateFilter, size = 'md' } = props;
  const { t, locale } = useSdI18n();
  const dates = useSdDateTime();
  const generated = useId();
  const id = props.id || 'D' + generated;
  const input = useRef<InputRef>(null);
  const focused = useRef<HTMLButtonElement>(null);
  const inline = useRef<HTMLButtonElement>(null);
  const panelId = id + '-panel';
  const menu = useRef<SdOperatorRef>(null);
  const [active, setActive] = useState<Date | null>(null);
  const [draft, edit] = useState<Draft>();
  const { chip, locked } = useFieldOperator(props);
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
  const field = useFormControlState<SdDateModelValue>(
    {
      ...props,
      name: props.name ?? id,
      // With a zone, mirror valid source values. Only a transform preserves unreadable input.
      model: transform || (day && dates.timeZone !== 'local') ? model : day,
      empty: !day && !text,
      requiredMessage: t('core.form.date.required'),
      validationError: issue,
      onReset: () => edit(undefined),
    },
    locked,
  );
  const { isViewed, readonly, disabled } = field;
  const editable = !disabled && !readonly && !isViewed;
  if (active && !editable) setActive(null);
  function commit(next: Date | null) {
    if (!editable) return;
    edit(undefined);
    const wire = serializeDay(next, dates, transform);
    if (transform ? wire === (model ?? null) : dateControlsEqual(next, day)) return;
    write(wire);
  }
  function write(wire: string | null) {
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
  function focusInputElement() {
    if (inline.current) inline.current.focus();
    else input.current?.focus();
  }
  function clear() {
    if (!editable) return;
    field.markAsTouched();
    setActive(null);
    commit(null);
  }
  function chooseCondition(value: Operator) {
    if (noData(value)) {
      // An explicit menu choice still clears a day supplied while the editor was locked.
      // A change to the operator prop alone must never emit a value.
      edit(undefined);
      setActive(null);
      if (day) write(null);
      queueMicrotask(() => menu.current?.focus());
    } else queueMicrotask(focusInputElement);
  }
  function open() {
    if (!editable || active) return;
    setActive(clampDate(day ?? dates.today(), min, max));
  }
  function close(returnFocus = false) {
    if (!active) return;
    setActive(null);
    field.markAsTouched();
    if (returnFocus) focusInputElement();
  }
  function allowed(date: Date) {
    return (!min || date >= min) && (!max || date <= max) && !blocked(date);
  }
  useImperativeHandle(ref, () => ({
    formControl: { ...field, value: day },
    inputId: id,
    panelId,
    isOpen: !!active,
    close,
    open,
    clear,
    blur: () => (inline.current ?? input.current)?.blur(),
    focusInputElement,
    focus() {
      focusInputElement();
      open();
    },
  }));

  const panel = active && (
    <CalendarPanel
      kind="date"
      focused={focused}
      id={panelId}
      close={close}
      autoId={props.autoId ? 'forms-date-' + props.autoId : undefined}
      label={
        t('core.form.date.open-picker') +
        ' · ' +
        (props['aria-label'] || props.label || props.placeholder || field.name)
      }
    >
      <MonthGrid
        active={clampDate(active, min, max)}
        setActive={setActive}
        focused={focused}
        today={dates.today()}
        min={min}
        max={max}
        allowed={allowed}
        dateClass={(date) => (dateControlsEqual(date, day) ? 'sd-date-selected' : '')}
        select={(date) => {
          commit(date);
          close(true);
        }}
      />
    </CalendarPanel>
  );
  return (
    <CalendarField
      kind="date"
      trigger={inline}
      options={props}
      field={field}
      id={id}
      input={input}
      panel={panel}
      panelId={panelId}
      close={() => close(true)}
      day={day}
      base={base}
      text={text}
      placeholder="dd/MM/yyyy"
      type={type}
      open={open}
      clear={clear}
      finish={finish}
      prefix={
        chip ? (
          <SdOperator
            ref={menu}
            model={operator}
            operators={operators}
            disabled={props.disabled}
            readonly={readonly}
            size={size === 'sm' ? 'sm' : 'md'}
            active={model != null && model !== ''}
            autoId={props.autoId ? 'forms-date-' + props.autoId + '-operator' : undefined}
            onModelChange={onOperatorChange}
            onChosen={chooseCondition}
          />
        ) : undefined
      }
    />
  );
}
