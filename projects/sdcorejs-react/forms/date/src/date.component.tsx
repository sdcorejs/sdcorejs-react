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
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdDateRef>;
  id?: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** The label of the field. It also names the field for a screen reader. */
  label?: string;
  /** The height of the field. */
  size?: Size;
  /** A hint under the field. An error takes its place. */
  helperText?: string;
  /** Shown while the field is empty. It does not replace the `label`. */
  placeholder?: string;
  /** Locks the field and leaves it out of `form.value`. */
  disabled?: FieldFlag;
  /** The field needs a value. The message shows after the field was used or the form was submitted. */
  required?: FieldFlag;
  /** Offers a button that empties the field. */
  clearable?: FieldFlag;
  /** The smallest value that is allowed. */
  min?: SdDateModelValue;
  /** The first day that can be chosen. */
  minDate?: SdDateModelValue;
  /** The largest value that is allowed. */
  max?: SdDateModelValue;
  /** The last day that can be chosen. */
  maxDate?: SdDateModelValue;
  dateFilter?: ((day: Date) => boolean) | null;
  /** The text form of the value, such as `ISOString`. Without it the value has no time zone, such as `2026/12/28`. */
  transform?: SdTemporalValueTransform;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  labelPlacement?: SdLabelPlacement;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  floatLabel?: 'auto' | 'always';
  /** Shows an icon instead of the message under the field. */
  hideInlineError?: FieldFlag;
  /** Makes the text of a viewed value a link. */
  hyperlink?: string | null;
  /** Replace the top, static or inline label. Keep a plain label for the calendar name. */
  renderLabel?: (label: string | undefined) => ReactNode;
  /** Draws the value when the field is `viewed`. */
  renderView?: (value: SdDateModelValue, text: string) => ReactNode;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  /** The chosen condition, such as `EQUAL`. */
  operator?: Operator;
  /** The conditions to choose from. With two or more, a menu stands before the value. */
  operators?: readonly Operator[];
  /** The user chose another condition. */
  onOperatorChange?: (value: Operator | undefined) => void;
  /** Every change by the user. Store the value here and pass it back as `model`. A write by the parent does not call it. */
  onModelChange?: (value: string | null) => void;
  /** After `onModelChange`, for other work such as loading data. Do not store the value here as well. */
  onSdChange?: (value: string | null) => void;
  /** The field got the focus. */
  onSdFocus?: () => void;
}
export interface SdDateRef {
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl<SdDateModelValue>;
  /** The panel is open. */
  readonly isOpen: boolean;
  /** The `id` of the input element. */
  readonly inputId: string;
  /** The `id` of the panel that the field opens. */
  readonly panelId: string;
  /** Closes the panel. */
  close(returnFocus?: boolean): void;
  /** Moves the focus to the field. */
  focus(): void;
  focusInputElement(): void;
  /** Opens the panel. */
  open(): void;
  /** Takes the focus away from the field. */
  blur(): void;
  /** Empties the field, as its button does. */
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
