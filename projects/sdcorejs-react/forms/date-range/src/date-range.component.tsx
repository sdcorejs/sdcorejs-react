import { useEffect, useId, useState, useRef, useImperativeHandle, type Ref } from 'react';
import { Input, type InputRef } from 'antd';
import { CalendarOutlined, CloseOutlined } from '@ant-design/icons';
import { DateUtilities } from '@sdcorejs/utils/fns';
import { useSdI18n } from '../../../core/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { CalendarPanel } from '../../date/src/calendar-panel.js';
import { MonthGrid } from '../../date/src/month-grid.js';
import { clampDate } from '../../date/src/calendar-period.js';
import { type SdFormControl, useSdFormControl } from '../../models/index.js';
import { inputSizes } from '../../input/src/input.adapter.js';
import type { SdDateProps } from '../../date/index.js';
import { boundary, display, asDay, serializeDay } from '../../date/src/date-adapter.js';
import { formatDateInput, getCaretPosition, parseDateInput } from '../../date/src/date-input.util.js';

export interface SdDateRangeValue {
  from?: string | null;
  to?: string | null;
}
export type SdDateRangeModelValue = SdDateRangeValue | null | undefined;
export interface SdDateRangeControlValue {
  from: Date | null;
  to: Date | null;
}
export interface SdDateRangeProps extends Pick<
  SdDateProps,
  | 'form'
  | 'autoId'
  | 'name'
  | 'size'
  | 'label'
  | 'helperText'
  | 'disabled'
  | 'readonly'
  | 'required'
  | 'clearable'
  | 'viewed'
  | 'hideInlineError'
  | 'min'
  | 'max'
  | 'transform'
  | 'appearance'
> {
  ref?: Ref<SdDateRangeRef>;
  model?: SdDateRangeModelValue;
  onModelChange?: (next: SdDateRangeValue) => void;
  onSdChange?: (value: SdDateRangeModelValue) => void;
}
export interface SdDateRangeRef {
  readonly formControl: SdFormControl<SdDateRangeControlValue | SdDateRangeModelValue>;
  readonly isOpen: boolean;
  readonly panelId: string;
  close(returnFocus?: boolean): void;
  focus(): void;
  open(): void;
  clear(): void;
}
const sides = ['from', 'to'] as const;
type Side = (typeof sides)[number];
type Pair = Record<Side, string>;

/** Two independently editable dates and a single named form entry. */
export function SdDateRange({ ref, ...props }: SdDateRangeProps) {
  const { model, transform, autoId, label, helperText, size = 'md' } = props;
  const dates = useSdDateTime();
  const { t } = useSdI18n();
  const id = 'DR' + useId();
  const first = useRef<InputRef>(null);
  const focused = useRef<HTMLButtonElement>(null);
  const panelId = id + '-panel';
  const pending = useRef<SdDateRangeValue | null>(null);
  const [draft, edit] = useState<{ key: string; pair: Pair }>();
  const [active, setActive] = useState<Date | null>(null);
  const from = asDay(model?.from, dates);
  const to = asDay(model?.to, dates);
  const base = { from: display(from), to: display(to) };
  const key = base.from + '|' + base.to;
  if (draft && draft.key !== key) edit(undefined);
  const text = draft?.key === key ? draft.pair : base;
  const start = parseDateInput(text.from);
  const end = parseDateInput(text.to);
  const min = boundary(props.min, dates);
  const max = boundary(props.max, dates);
  const labels = { from: t('core.form.date-range.from'), to: t('core.form.date-range.to') };
  const names = {
    from: label ? label + ': ' + labels.from : labels.from,
    to: label ? label + ': ' + labels.to : labels.to,
  };
  function issue(a: Date | null, b: Date | null) {
    if (min && ((a && a < min) || (b && b < min))) return t('core.form.date-range.invalid-min');
    if (max && ((a && a > max) || (b && b > max))) return t('core.form.date-range.invalid-max');
    if (a && b && a > b) return t('core.form.date.invalid-date');
  }
  const malformed = !!((text.from && !start) || (text.to && !end));
  const invalid = malformed ? t('core.form.date.invalid-date') : issue(start, end);
  const field = useSdFormControl<SdDateRangeControlValue | SdDateRangeModelValue>({
    ...props,
    name: props.name ?? id,
    model: transform || dates.timeZone !== 'local' ? model : { from, to },
    empty: !text.from || !text.to,
    requiredMessage: t('core.form.date-range.required'),
    validationError: invalid,
  });
  const { disabled, isInline, isViewed, readonly, required, visibleErrorMessage: error } = field;
  const editable = !disabled && !isViewed && !readonly;
  if (active && !editable) setActive(null);
  // A host reset between endpoint focus changes supersedes the pending business event.
  const externalFrom = model?.from ?? null;
  const externalTo = model?.to ?? null;
  useEffect(() => {
    const value = pending.current;
    if (value && (!editable || value.from !== externalFrom || value.to !== externalTo))
      pending.current = null;
  }, [externalFrom, externalTo, editable]);
  const described = error || helperText ? id + '-hint' : undefined;
  function save(a: Date | null, b: Date | null, notify: boolean) {
    if (!editable) return;
    const next = { from: serializeDay(a, dates, transform), to: serializeDay(b, dates, transform) };
    edit(undefined);
    if (next.from !== (model?.from ?? null) || next.to !== (model?.to ?? null)) {
      field.markAsDirty();
      pending.current = next;
      props.onModelChange?.(next);
    }
    if (notify) {
      pending.current = null;
      props.onSdChange?.(next);
    }
  }
  function settle(enter: boolean) {
    if (!editable) return;
    field.markAsTouched();
    if (!malformed && (draft || enter)) save(start, end, enter);
  }
  function leave() {
    const next = pending.current;
    pending.current = null;
    if (editable && next) props.onSdChange?.(next);
  }
  function clear() {
    if (!editable) return;
    field.markAsTouched();
    field.markAsDirty();
    setActive(null);
    save(null, null, true);
  }
  function open() {
    if (!editable || active) return;
    setActive(clampDate(start ?? end ?? dates.today(), min, max));
  }
  function close(returnFocus = false) {
    if (!active) return;
    setActive(null);
    field.markAsTouched();
    pending.current = null;
    props.onSdChange?.(model);
    if (returnFocus) first.current?.focus();
  }
  function select(day: Date) {
    // A first day replaces both old endpoints in one controlled write.
    if (!start || end || day < start) {
      save(day, null, false);
      return;
    }
    setActive(null);
    field.markAsTouched();
    save(start, day, true);
    first.current?.focus();
  }
  function dateClass(day: Date) {
    if (day.getTime() === start?.getTime()) return 'sd-date-range-start';
    if (day.getTime() === end?.getTime()) return 'sd-date-range-end';
    return start && end && start < day && day < end ? 'sd-date-range-in-range' : '';
  }
  useImperativeHandle(ref, () => ({
    formControl: field,
    clear,
    open,
    close,
    isOpen: !!active,
    panelId,
    focus: () => first.current?.focus(),
  }));
  const count = start && end && !invalid ? DateUtilities.calendarDayDifference(start, end) + 1 : 0;
  const summary = count
    ? display(start, 'dd/MM') +
      ' – ' +
      display(end) +
      ' · ' +
      t(count === 1 ? 'core.form.date-range.summary-day' : 'core.form.date-range.summary-days', { count })
    : start && !end
      ? t('core.form.date-range.pick-end')
      : '';
  const pickerTitle = t('core.form.date-range.open-picker');
  const group = label || labels.from + ' / ' + labels.to;
  if (isViewed)
    return (
      <div className="sd-input">
        {label && <span className="sd-input__label">{label}</span>}
        <span>{from || to ? (base.from || '…') + ' → ' + (base.to || '…') : '--'}</span>
      </div>
    );
  return (
    <fieldset
      className="sd-date-range"
      aria-label={group}
      onBlur={(e) => {
        if (!active && (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)))
          leave();
      }}
    >
      {label && (
        <legend>
          {label}
          {required && <span aria-hidden="true"> *</span>}
        </legend>
      )}
      <div className="sd-date-range__row">
        {sides.map((side) => (
          <div className="sd-date-range__field" key={side}>
            <label htmlFor={id + side}>{labels[side]}</label>
            <Input
              ref={side === 'from' ? first : undefined}
              value={text[side]}
              id={id + side}
              name={field.name + '-' + side}
              inputMode="numeric"
              autoComplete="off"
              placeholder="dd/MM/yyyy"
              aria-label={names[side]}
              aria-describedby={described}
              required={required}
              disabled={disabled}
              readOnly={readonly}
              status={error ? 'error' : undefined}
              aria-invalid={!!error}
              data-autoid={autoId ? 'forms-date-range-' + autoId + '-' + side : undefined}
              size={inputSizes[size]}
              variant={
                isInline
                  ? 'borderless'
                  : (props.appearance ?? props.form?.appearance) === 'fill'
                    ? 'filled'
                    : 'outlined'
              }
              onChange={(e) => {
                if (!editable) return;
                const el = e.target;
                const insert = !(e.nativeEvent as InputEvent).inputType?.startsWith('delete');
                const next = formatDateInput(el.value, insert);
                const pos = getCaretPosition(el.value, el.selectionStart ?? el.value.length, next, insert);
                field.markAsDirty();
                edit({ key, pair: { ...text, [side]: next } });
                queueMicrotask(() => {
                  if (el.isConnected && el === el.ownerDocument.activeElement && el.value === next)
                    el.setSelectionRange(pos, pos);
                });
              }}
              onPointerDown={() => close()}
              onBlur={() => settle(false)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === 'Enter') {
                  e.preventDefault();
                  settle(true);
                }
                if (e.key === 'ArrowDown' && e.altKey) {
                  e.preventDefault();
                  open();
                }
              }}
            />
          </div>
        ))}
        <div className="sd-date-range__actions">
          {editable && (props.clearable ?? true) && !required && !!(text.from || text.to || from || to) && (
            <button
              type="button"
              className="sd-input__clear"
              aria-label={t('core.form.date-range.clear')}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                clear();
                first.current?.focus();
              }}
            >
              <CloseOutlined aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="sd-input__clear"
            aria-label={pickerTitle}
            aria-haspopup="dialog"
            aria-expanded={!!active}
            aria-controls={active ? panelId : undefined}
            disabled={!editable}
            onClick={() => (active ? close(true) : open())}
          >
            <CalendarOutlined aria-hidden="true" />
          </button>
        </div>
      </div>
      {(error || helperText) && (
        <span
          id={described}
          role={error ? 'alert' : undefined}
          className={error && props.hideInlineError ? 'sd-date-range__hidden' : undefined}
        >
          {error || helperText}
        </span>
      )}
      {active && (
        <CalendarPanel
          kind="date-range"
          id={panelId}
          focused={focused}
          close={close}
          autoId={autoId ? 'forms-date-range-' + autoId : undefined}
          label={pickerTitle + ' · ' + group}
        >
          <output aria-live="polite" aria-atomic="true" className="sd-month__summary">
            {summary}
          </output>
          <MonthGrid
            active={clampDate(active, min, max)}
            setActive={setActive}
            today={dates.today()}
            min={min}
            max={max}
            focused={focused}
            allowed={(day) => (!min || day >= min) && (!max || day <= max)}
            dateClass={dateClass}
            select={select}
          />
        </CalendarPanel>
      )}
    </fieldset>
  );
}
