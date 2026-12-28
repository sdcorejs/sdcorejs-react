import { useId, useImperativeHandle, useRef, useState } from 'react';
import type { InputRef } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { DatetimePanel } from './datetime-panel.js';
import { useSdFormControl } from '../../models/index.js';
import { fieldFlag } from '../../models/src/field-flag.js';
import { calendarFlags, CalendarField } from '../../date/src/calendar-field.js';
import { display } from '../../date/src/date-adapter.js';
import {
  boundary,
  carrier,
  formatDatetimeInput,
  inputFormat,
  parseEdit,
  serialize,
} from './datetime-adapter.js';
import type { SdDatetimeModelValue, SdDatetimeProps } from './datetime.types.js';

type Draft = { base: string; precision: boolean; text: string; error?: 'format' | 'calendar' };

/** Controlled date and time editor. A complete display can commit immediately, shorthand waits for confirmation. */
export function SdDatetime({ ref, ...options }: SdDatetimeProps) {
  const props = { ...options, ...calendarFlags(options) };
  const { model, transform } = props;
  const showSeconds = fieldFlag(options.showSeconds);
  const generated = useId();
  const id = props.id || 'DT' + generated;
  const dates = useSdDateTime();
  const { t, locale } = useSdI18n();
  const input = useRef<InputRef>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = id + '-panel';
  const [picker, setPicker] = useState<{ base: string; seconds: boolean; zone: string; initial: Date }>();
  const [draft, edit] = useState<Draft>();
  const value = carrier(model, dates);
  const format = inputFormat(showSeconds);
  const base = display(value, format);
  const expired = draft && (draft.base !== base || draft.precision !== showSeconds);
  if (expired) edit(undefined);
  const current = expired ? undefined : draft;
  const text = current?.text ?? base;
  const min = boundary(props.min ?? props.minDate, dates, showSeconds);
  const max = boundary(props.max ?? props.maxDate, dates, showSeconds);
  function constraint(d: Date | null) {
    if (!d) return;
    if (min && d < min) return t('core.form.datetime.min-date', { date: min.toLocaleDateString(locale) });
    if (max && d > max) return t('core.form.datetime.max-date', { date: max.toLocaleDateString(locale) });
  }
  const issue =
    current?.error === 'format'
      ? t('core.form.datetime.invalid-format')
      : current?.error === 'calendar'
        ? t('core.form.datetime.invalid-date')
        : constraint(parseEdit(text).value);
  const field = useSdFormControl<SdDatetimeModelValue>({
    ...props,
    name: props.name ?? id,
    model: transform || (value && dates.timeZone !== 'local') ? model : base || null,
    empty: !base && !text,
    requiredMessage: t('core.form.datetime.required'),
    validationError: issue,
    onReset: () => edit(undefined),
  });
  const editable = !field.readonly && !field.disabled && !field.isViewed;
  if (
    picker &&
    (!editable || picker.base !== base || picker.seconds !== showSeconds || picker.zone !== dates.timeZone)
  )
    setPicker(undefined);
  function commit(next: Date | null) {
    if (!editable) return;
    edit(undefined);
    const wire = serialize(next, dates, showSeconds, transform);
    if (next && !wire) return;
    if (transform ? wire === (model ?? null) : display(next, format) === base) return;
    field.markAsDirty();
    props.onModelChange?.(wire);
    props.onSdChange?.(wire);
  }
  function type(raw: string, caret: number, insert: boolean) {
    if (!editable) return;
    field.markAsDirty();
    const next = insert && caret === raw.length ? formatDatetimeInput(raw, showSeconds) : raw;
    const reading = parseEdit(next);
    if (reading.value && display(reading.value, format) === next) commit(reading.value);
    else edit({ base, precision: showSeconds, text: next });
  }
  function clear() {
    if (!editable) return;
    field.markAsTouched();
    setPicker(undefined);
    commit(null);
  }
  function finish() {
    if (!editable) return;
    field.markAsTouched();
    if (!current) return;
    if (!text) return commit(null);
    const reading = parseEdit(text.trim());
    if (reading.value) commit(reading.value);
    else edit({ ...current, error: reading.error });
  }
  function focusInputElement() {
    if (trigger.current) trigger.current.focus();
    else input.current?.focus();
  }
  function open() {
    if (!editable || picker) return;
    setPicker({ base, seconds: showSeconds, zone: dates.timeZone, initial: value ?? dates.now() });
  }
  function close(restore = false) {
    if (!picker) return;
    setPicker(undefined);
    field.markAsTouched();
    if (restore) focusInputElement();
  }
  useImperativeHandle(ref, () => ({
    formControl: { ...field, value: base || null },
    inputId: id,
    panelId,
    isOpen: !!picker,
    open,
    clear,
    enterInlineEdit: () => {
      if (field.isInline) open();
    },
    close: () => close(true),
    blur: () => (trigger.current ?? input.current)?.blur(),
    focusInputElement,
    focus() {
      focusInputElement();
      open();
    },
  }));
  const panel = picker && (
    <DatetimePanel
      id={panelId}
      autoId={props.autoId ? 'forms-datetime-' + props.autoId : undefined}
      label={
        t('core.form.datetime.open-picker') +
        ' · ' +
        (props['aria-label'] || props.label || props.placeholder || field.name)
      }
      initial={picker.initial}
      min={min}
      max={max}
      seconds={showSeconds}
      constraint={constraint}
      close={close}
      apply={(next) => {
        commit(next);
        close(true);
      }}
    />
  );
  return (
    <CalendarField
      kind="datetime"
      options={props}
      field={field}
      id={id}
      input={input}
      panel={panel}
      trigger={trigger}
      panelId={panelId}
      close={() => close(true)}
      base={base}
      text={text}
      placeholder={format}
      type={type}
      finish={() => {
        if (!picker) finish();
      }}
      clear={clear}
      open={open}
    />
  );
}
