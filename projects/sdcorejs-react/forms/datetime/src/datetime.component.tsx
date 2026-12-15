import { useId, useImperativeHandle, useRef, useState } from 'react';
import type { InputRef } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import type { SdModalRef } from '../../../components/modal/index.js';
import { useSdFormControl } from '../../models/index.js';
import { CalendarField } from '../../date/src/calendar-field.js';
import { display } from '../../date/src/date-adapter.js';
import {
  carrier,
  boundary,
  fromNative,
  inputFormat,
  nativeText,
  parseEdit,
  serialize,
} from './datetime-adapter.js';
import type { SdDatetimeModelValue, SdDatetimeProps } from './datetime.types.js';

type Draft = { base: string; precision: boolean; text: string; error?: 'format' | 'calendar' };

/** Controlled date and time editor. A complete display can commit immediately, shorthand waits for confirmation. */
export function SdDatetime({ ref, ...props }: SdDatetimeProps) {
  const { model, transform, showSeconds = false } = props;
  const generated = useId();
  const id = props.id || 'DT' + generated;
  const dates = useSdDateTime();
  const { t, locale } = useSdI18n();
  const input = useRef<InputRef>(null);
  const modal = useRef<SdModalRef>(null);
  const [selected, select] = useState('');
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
    model: transform || dates.timeZone !== 'local' ? model : base || null,
    empty: !base && !text,
    requiredMessage: t('core.form.datetime.required'),
    validationError: issue,
  });
  const editable = !field.readonly && !field.disabled && !field.isViewed;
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
  function type(raw: string) {
    if (!editable) return;
    field.markAsDirty();
    const reading = parseEdit(raw);
    if (reading.value && display(reading.value, format) === raw) commit(reading.value);
    else edit({ base, precision: showSeconds, text: raw });
  }
  function clear() {
    if (!editable) return;
    field.markAsTouched();
    commit(null);
  }
  function finish() {
    if (!editable) return;
    field.markAsTouched();
    if (!current) return;
    if (!text) return commit(null);
    const reading = parseEdit(text);
    if (reading.value) commit(reading.value);
    else edit({ ...current, error: reading.error });
  }
  function open() {
    if (!editable) return;
    select(nativeText(value ?? dates.now(), showSeconds));
    modal.current?.open();
  }
  useImperativeHandle(ref, () => ({
    formControl: field,
    open,
    clear,
    close: () => modal.current?.close(),
    blur: () => input.current?.blur(),
    focusInputElement: () => input.current?.focus(),
    focus() {
      input.current?.focus();
      open();
    },
  }));
  const pickerValue = fromNative(selected);
  return (
    <CalendarField
      kind="datetime"
      options={props}
      field={field}
      id={id}
      input={input}
      modal={modal}
      base={base}
      text={text}
      placeholder={format}
      selected={selected}
      select={select}
      pickerValue={pickerValue}
      pickerError={constraint(pickerValue)}
      min={nativeText(min, showSeconds)}
      max={nativeText(max, showSeconds)}
      step={showSeconds ? 1 : 60}
      now={() => select(nativeText(dates.now(), showSeconds))}
      commit={commit}
      type={type}
      finish={finish}
      clear={clear}
      open={open}
    />
  );
}
