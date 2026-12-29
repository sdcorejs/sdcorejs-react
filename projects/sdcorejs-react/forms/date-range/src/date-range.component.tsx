import { FieldLabel } from '../../label/src/label.component.js';
import {
  Fragment,
  useEffect,
  useId,
  useState,
  useRef,
  useImperativeHandle,
  type Ref,
  type ReactNode,
} from 'react';
import { Input, type InputRef } from 'antd';
import {
  GlyphArrowRight,
  GlyphCalendar,
  GlyphCircleAlert,
  GlyphX,
} from '../../../components/icon/src/lucide.js';
import { DateUtilities } from '@sdcorejs/utils/fns';
import { useSdI18n } from '../../../core/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { InlineCalendar } from '../../date/src/inline-calendar.js';
import { CalendarPanel } from '../../date/src/calendar-panel.js';
import { MonthGrid } from '../../date/src/month-grid.js';
import { clampDate } from '../../date/src/calendar-period.js';
import type { Operator } from '@sdcorejs/utils/models';
import type { SdFormControl } from '../../models/index.js';
import { useFormControlState } from '../../models/src/form-control.js';
import { fieldFlag, type FieldFlag } from '../../models/src/field-flag.js';
import { SdOperator, type SdOperatorRef } from '../../../components/operator/index.js';
import { SdButton } from '../../../components/button/index.js';
import { useFieldOperator, noData } from '../../../components/operator/src/operator-adapter.js';
import { sdSerializeDataValue } from '../../../utilities/data-state/index.js';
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
  | 'floatLabel'
  | 'renderLabel'
  | 'operators'
  | 'operator'
  | 'onOperatorChange'
  | 'readonly'
  | 'viewed'
  | 'min'
  | 'max'
  | 'transform'
  | 'appearance'
> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdDateRangeRef>;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  /** Locks the field and leaves it out of `form.value`. */
  disabled?: FieldFlag;
  /** The field needs a value. The message shows after the field was used or the form was submitted. */
  required?: FieldFlag;
  /** Shows an icon instead of the message under the field. */
  hideInlineError?: FieldFlag;
  /** Offers a button that empties the field. */
  clearable?: FieldFlag;
  /** Replace the static or inline display. Partial ranges keep the arrow in text. */
  renderView?: (value: SdDateRangeModelValue, text: string) => ReactNode;
  /** The value. The parent owns it and passes the new one after `onModelChange`. */
  model?: SdDateRangeModelValue;
  /** Every change by the user. Store the value here and pass it back as `model`. A write by the parent does not call it. */
  onModelChange?: (next: SdDateRangeValue) => void;
  /** After `onModelChange`, for other work such as loading data. Do not store the value here as well. */
  onSdChange?: (value: SdDateRangeModelValue) => void;
}
export interface SdDateRangeRef {
  /** The input pair always uses local calendar carriers, even for transformed models. */
  readonly formControl: SdFormControl<SdDateRangeControlValue>;
  readonly id1: string;
  readonly id2: string;
  /** The panel is open. */
  readonly isOpen: boolean;
  /** The `id` of the panel that the field opens. */
  readonly panelId: string;
  /** Closes the panel. */
  close(returnFocus?: boolean): void;
  /** Moves the focus to the field. */
  focus(): void;
  /** Opens the panel. */
  open(): void;
  /** Opens the editor of a field with `viewed="inline"`. */
  enterInlineEdit(): void;
  /** Empties the field, as its button does. */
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
  const inline = useRef<HTMLButtonElement>(null);
  const first = useRef<InputRef>(null);
  const menu = useRef<SdOperatorRef>(null);
  const { chip, locked } = useFieldOperator(props);
  const inactive = fieldFlag(props.disabled);
  const auto = autoId ? 'forms-date-range-' + autoId : undefined;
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
  const title = props['aria-label'] || label;
  const names = {
    from: title ? title + ': ' + labels.from : labels.from,
    to: title ? title + ': ' + labels.to : labels.to,
  };
  function issue(a: Date | null, b: Date | null) {
    if (min && ((a && a < min) || (b && b < min))) return t('core.form.date-range.invalid-min');
    if (max && ((a && a > max) || (b && b > max))) return t('core.form.date-range.invalid-max');
    if (a && b && a > b) return t('core.form.date-range.invalid-order');
  }
  const malformed = !!((text.from && !start) || (text.to && !end));
  const invalid = malformed ? t('core.form.date.invalid-date') : issue(start, end);
  const editor = { from, to };
  const externalFrom = model?.from ?? null;
  const externalTo = model?.to ?? null;
  // v19 starts at null. Equivalent empty writes preserve the last registered shape,
  // including an explicit pair of nulls after the user clears a real range.
  const [registered, register] = useState<SdDateRangeModelValue>(null);
  if ((registered?.from ?? null) !== externalFrom || (registered?.to ?? null) !== externalTo) register(model);
  const hasValue = !!(model?.from || model?.to);
  const field = useFormControlState<SdDateRangeControlValue | SdDateRangeModelValue>(
    {
      ...props,
      required: fieldFlag(props.required),
      disabled: inactive,
      name: props.name ?? id,
      model: transform || dates.timeZone !== 'local' ? registered : editor,
      empty: !text.from || !text.to,
      requiredMessage: t('core.form.date-range.required'),
      validationError: invalid,
      unfinished: malformed,
      onReset: () => edit(undefined),
    },
    locked,
  );
  const { disabled, isInline, isViewed, readonly, required, visibleErrorMessage: error } = field;
  const editable = !disabled && !isViewed && !readonly;
  if (active && !editable) setActive(null);
  // A host reset between endpoint focus changes supersedes the pending business event.
  useEffect(() => {
    const value = pending.current;
    if (value && (!editable || value.from !== externalFrom || value.to !== externalTo))
      pending.current = null;
  }, [externalFrom, externalTo, editable]);
  const described = error || helperText ? id + '-hint' : undefined;
  function save(a: Date | null, b: Date | null, notify: boolean) {
    const next = { from: serializeDay(a, dates, transform), to: serializeDay(b, dates, transform) };
    edit(undefined);
    if (next.from !== externalFrom || next.to !== externalTo) {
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
  function focus() {
    if (inline.current) inline.current.focus();
    else first.current?.focus();
  }
  function chooseCondition(value: Operator) {
    if (!noData(value)) {
      queueMicrotask(focus);
      return;
    }
    // A direct no-data choice can also clear a parent write made while locked.
    setActive(null);
    edit(undefined);
    pending.current = null;
    if (hasValue) save(null, null, true);
    queueMicrotask(() => menu.current?.focus());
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
    if (returnFocus) focus();
  }
  function select(day: Date) {
    if (!editable) return;
    // A first day replaces both old endpoints in one controlled write.
    if (!start || end || day < start) {
      save(day, null, false);
      return;
    }
    finish(start, day);
  }
  function finish(a: Date, b: Date) {
    setActive(null);
    field.markAsTouched();
    save(a, b, true);
    focus();
  }
  function dateClass(day: Date) {
    if (day.getTime() === start?.getTime()) return 'sd-date-range-start';
    if (day.getTime() === end?.getTime()) return 'sd-date-range-end';
    return start && end && start < day && day < end ? 'sd-date-range-in-range' : '';
  }
  useImperativeHandle(ref, () => ({
    formControl: { ...field, value: editor },
    id1: id + 'from',
    id2: id + 'to',
    clear,
    open,
    enterInlineEdit: () => {
      if (isInline) open();
    },
    close,
    isOpen: !!active,
    panelId,
    focus,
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
  // Common reporting periods, cut to the allowed days. A period outside the limits is not offered.
  const today = dates.today();
  const [year, month] = [today.getFullYear(), today.getMonth()];
  const quarter = month - (month % 3);
  const periods: [string, Date, Date][] = [
    [t('core.form.date-range.last-days', { count: 7 }), new Date(year, month, today.getDate() - 6), today],
    [t('core.form.date-range.this-month'), new Date(year, month, 1), new Date(year, month + 1, 0)],
    [t('core.form.date-range.this-quarter'), new Date(year, quarter, 1), new Date(year, quarter + 3, 0)],
  ];
  const shortcuts = periods
    .map(([title, a, b]) => ({
      title,
      range: [min && a < min ? min : a, max && b > max ? max : b] as [Date, Date],
    }))
    .filter(({ range: [a, b] }) => a <= b);
  const group = title || labels.from + ' / ' + labels.to;
  const caption = props.renderLabel ? props.renderLabel(label) : label;
  const formatted = from || to ? base.from + ' → ' + base.to : '';
  function view() {
    return props.renderView ? props.renderView(model, formatted) : formatted || '--';
  }
  function toggle() {
    if (active) close(true);
    else open();
  }
  if (isViewed || (isInline && readonly))
    return (
      <div className="sd-input">
        {caption && <span className="sd-input__label">{caption}</span>}
        {view()}
      </div>
    );
  return (
    <fieldset
      className="sd-date-range"
      aria-label={group}
      data-inline={isInline}
      data-size={size}
      data-autoid={auto}
      data-disabled={disabled}
      data-required={required}
      data-empty={!from || !to}
      data-value={sdSerializeDataValue(editor)}
      data-invalid={!!field.visibleErrorMessage}
      data-error-message={field.errorMessage}
      onBlur={(e) => {
        if (!active && (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget))) {
          if (isInline && editable) field.markAsTouched();
          leave();
        }
      }}
    >
      {!isInline && caption && (
        <legend
          className="sd-field-legend"
          onClick={(e) => {
            // The visible caption focuses the first date, like the label of a single field.
            if (e.target instanceof Element && !e.target.closest('button, a, input')) first.current?.focus();
          }}
        >
          {caption}
          {required && (
            <span className="sd-label__required" aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </legend>
      )}
      <div className="sd-date-range__row">
        {chip && (
          <SdOperator
            ref={menu}
            model={props.operator}
            operators={props.operators}
            disabled={inactive}
            readonly={readonly}
            size={size === 'sm' ? 'sm' : 'md'}
            active={hasValue}
            autoId={auto ? auto + '-operator' : undefined}
            onModelChange={props.onOperatorChange}
            onChosen={chooseCondition}
          />
        )}
        {isInline && (
          <InlineCalendar
            ref={inline}
            id={id}
            label={group}
            caption={caption}
            hint={described}
            disabled={disabled}
            aria-expanded={!!active}
            aria-controls={active ? panelId : undefined}
            aria-invalid={!!error}
            onClick={toggle}
          >
            {view()}
          </InlineCalendar>
        )}
        <div
          className="sd-date-range__frame"
          data-appearance={(props.appearance ?? props.form?.appearance) === 'fill' ? 'fill' : 'outline'}
        >
          {sides.map((side) =>
            isInline ? (
              <input
                key={side}
                type="hidden"
                id={id + side}
                name={field.name + '-' + side}
                value={base[side]}
                disabled={disabled}
              />
            ) : (
              <Fragment key={side}>
                {side === 'to' && <GlyphArrowRight className="sd-date-range__arrow" aria-hidden="true" />}
                <div className="sd-date-range__field sd-input sd-input__field" data-size={size}>
                  <FieldLabel id={id + side} label={labels[side]} required={false} />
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
                    data-autoid={auto ? auto + '-' + side : undefined}
                    data-qclabel={label}
                    size={inputSizes[size]}
                    classNames={{ input: 'sd-input__editor' }}
                    variant="borderless"
                    onChange={(e) => {
                      if (!editable) return;
                      const el = e.target;
                      const insert = !(e.nativeEvent as InputEvent).inputType?.startsWith('delete');
                      const next = formatDateInput(el.value, insert);
                      const pos = getCaretPosition(
                        el.value,
                        el.selectionStart ?? el.value.length,
                        next,
                        insert,
                      );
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
                      // Enter ends the text and submits a form, as in the other fields.
                      if (e.key === 'Enter') settle(true);
                      if (e.key === 'ArrowDown' && e.altKey) {
                        e.preventDefault();
                        open();
                      }
                    }}
                  />
                </div>
              </Fragment>
            ),
          )}
          <div className="sd-date-range__actions">
            {error && fieldFlag(props.hideInlineError) && (
              <span className="sd-input__error" aria-hidden="true" title={error}>
                <GlyphCircleAlert />
              </span>
            )}
            {editable &&
              fieldFlag(props.clearable, true) &&
              !required &&
              !!(text.from || text.to || from || to) && (
                <button
                  type="button"
                  className="sd-input__clear"
                  aria-label={t('core.form.date-range.clear')}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    clear();
                    focus();
                  }}
                >
                  <GlyphX aria-hidden="true" />
                </button>
              )}
            {!isInline && (
              <button
                type="button"
                className="sd-input__clear"
                aria-label={pickerTitle}
                aria-haspopup="dialog"
                aria-expanded={!!active}
                aria-controls={active ? panelId : undefined}
                disabled={!editable}
                onClick={toggle}
              >
                <GlyphCalendar aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
      {(error || helperText) && (
        <span
          id={described}
          role={error ? 'alert' : undefined}
          className={error && fieldFlag(props.hideInlineError) ? 'sd-input__hidden' : undefined}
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
          autoId={auto}
          label={pickerTitle + ' · ' + group}
        >
          {shortcuts.length > 0 && (
            <div className="sd-date-range-panel__quick">
              {shortcuts.map(({ title, range }) => (
                <SdButton key={title} size="sm" type="light" title={title} onClick={() => finish(...range)} />
              ))}
            </div>
          )}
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
