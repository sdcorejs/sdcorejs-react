import { useId, useRef, useState, useImperativeHandle, useMemo } from 'react';
import { CalendarOutlined } from '@ant-design/icons';
import { useSdI18n } from '../../../core/index.js';
import { sdSerializeDataValue } from '../../../utilities/data-state/index.js';
import { CalendarPanel } from './calendar-panel.js';
import { SdButton } from '../../../components/button/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { useSdFormControl } from '../../models/index.js';
import { boundary } from '../../date/src/date-adapter.js';
import {
  chipFlag,
  chipAutoId,
  ChipField,
  useChipEditor,
  mayRemove,
  useChipLabels,
} from '../../chip/src/chip-field.js';
import { clampDate } from './calendar-period.js';
import { MonthGrid } from './month-grid.js';
import {
  calendarDays,
  calendarFormat,
  carrier,
  dayKey,
  firstDay,
  offsetDay,
  wireDays,
} from './chip-calendar.adapter.js';
import type { SdChipCalendarModel, SdChipCalendarProps } from './chip-calendar.types.js';

/** Multiple calendar days. Each valid toggle commits immediately, including while the dialog is open. */
export function SdChipCalendar({ ref, ...props }: SdChipCalendarProps) {
  const { model, transform, removable, displayFormat } = props;
  const clearable = chipFlag(props.clearable);
  const required = chipFlag(props.required);
  const disabled = chipFlag(props.disabled);
  const { t, locale } = useSdI18n();
  const dates = useSdDateTime();
  const generated = useId();
  const id = props.id || 'CC' + generated;
  const focused = useRef<HTMLButtonElement>(null);
  const panelId = id + '-panel';
  const autoId = chipAutoId('chip-calendar', props.autoId);
  const fullDate = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }),
    [locale],
  );
  const days = useMemo(() => calendarDays(model, dates), [model, dates]);
  const sorted = useMemo(() => [...days].sort(), [days]);
  const chosen = useMemo(() => new Set(days), [days]);
  // Angular's editor keeps day keys. A transformed form mirrors the public model until a user edit.
  const normalized = model == null ? null : days;
  const format = useMemo(() => calendarFormat(displayFormat, locale), [displayFormat, locale]);
  const { max, full, requiredMessage, validationError } = useChipLabels('chip-calendar', days.length, props);
  const field = useSdFormControl<SdChipCalendarModel>({
    ...props,
    name: props.name || id,
    disabled,
    required,
    model: transform ? model : normalized,
    empty: days.length === 0,
    requiredMessage,
    validationError,
  });
  const editable = !field.disabled && !field.readonly && !field.isViewed;
  const [active, setActive] = useState<Date | null>(null);
  const [message, announce] = useState<string>();
  // Drop the active month if a parent switches the open picker into a non-editable state.
  if (active && !editable) setActive(null);
  const min = boundary(props.minDate, dates);
  const end = boundary(props.maxDate, dates);
  const canRemove = (key: string) => mayRemove(key, removable);
  const {
    editor: trigger,
    preview,
    focus,
    leave,
  } = useChipEditor<HTMLInputElement>(!!props.renderPreview, field.disabled || field.isViewed);
  const limit = props.maxVisible;
  const visibleDays = active || limit == null || limit < 0 ? sorted : sorted.slice(0, limit);
  const hiddenCount = sorted.length - visibleDays.length;
  const hasRemovable = useMemo(() => days.some((key) => mayRemove(key, removable)), [days, removable]);
  function locked() {
    announce(t('core.form.chip-calendar.locked'));
  }
  function open() {
    if (!editable || active) return;
    const start = firstDay(days, dates.today(), boundary(props.startAt, dates));
    setActive(clampDate(start, min, end));
  }
  function close(returnFocus = false) {
    if (!active) return;
    setActive(null);
    field.markAsTouched();
    if (returnFocus) focus();
    else leave();
  }
  function update(next: string[]) {
    const value = wireDays(next, dates, transform);
    field.markAsDirty();
    announce(undefined);
    props.onModelChange?.(value);
    props.onSdChange?.(value);
  }
  function remove(key: string) {
    if (!editable || !chosen.has(key)) return;
    if (!canRemove(key)) return locked();
    update(days.filter((day) => day !== key));
    if (!active) focus();
  }
  function clear() {
    if (!editable) return;
    const next = days.filter((key) => !canRemove(key));
    if (next.length !== days.length) update(next);
    if (!active) focus();
  }
  function allowed(date: Date) {
    if ((min && date < min) || (end && date > end)) return false;
    const key = dayKey(date);
    if (chosen.has(key)) return canRemove(key);
    return !full && (!props.dateFilter || props.dateFilter(new Date(date)));
  }
  function dateClass(date: Date) {
    const key = dayKey(date);
    if (!chosen.has(key)) return '';
    return canRemove(key) ? 'sd-chip-calendar-selected' : 'sd-chip-calendar-selected sd-chip-calendar-locked';
  }
  function available(first: Date, after: Date) {
    const start = min && min > first ? min : first;
    if (start >= after || (end && start > end)) return false;
    if (full) {
      if (!hasRemovable) return false;
      const from = dayKey(start);
      const through = dayKey(end && end < after ? end : offsetDay(after, -1));
      return days.some((key) => key >= from && key <= through && canRemove(key));
    }
    for (let date = start; date < after && (!end || date <= end); date = offsetDay(date, 1)) {
      if (allowed(date)) return true;
    }
    return false;
  }
  function toggle(value: Date | null) {
    if (!editable || !value || !Number.isFinite(value.getTime())) return;
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    if (!allowed(date)) return;
    const key = dayKey(date);
    if (chosen.has(key)) remove(key);
    else update([...days, key]);
  }
  useImperativeHandle(ref, () => ({
    formControl: { ...field, value: normalized },
    isOpen: !!active,
    inputId: id,
    panelId,
    autoId,
    isViewed: field.isViewed,
    days,
    sortedDays: sorted,
    visibleDays,
    hiddenCount,
    hasRemovable,
    isRemovable: canRemove,
    dateClass,
    full,
    focus,
    open,
    close,
    remove,
    clear,
    onSelectDate: toggle,
  }));
  const placeholder = props.placeholder || t('core.form.chip-calendar.placeholder');
  const title = props.label || props['aria-label'] || t('core.form.chip-calendar.dialog-label');
  const count = t('core.form.chip-calendar.selected-count', { count: days.length });
  const relationship = {
    'aria-haspopup': 'dialog',
    'aria-expanded': !!active,
    'aria-controls': active ? panelId : undefined,
  } as const;
  const panel = active && (
    <CalendarPanel id={panelId} label={title} autoId={autoId} close={close} focused={focused}>
      <div className="sd-month__summary">
        {count} ·{' '}
        {max > 0 ? t('core.form.chip-calendar.max-count', { max }) : t('core.form.chip-calendar.no-limit')}
        <div aria-live="polite">{full && t('core.form.chip-calendar.full', { max })}</div>
      </div>
      <MonthGrid
        focused={focused}
        active={clampDate(active, min, end)}
        setActive={setActive}
        today={dates.today()}
        dateClass={dateClass}
        available={available}
        min={min}
        max={end}
        allowed={allowed}
        select={toggle}
      />
      <div className="sd-month__footer">
        {clearable && (
          <span data-chip-calendar-clear-all="">
            <SdButton
              title={t('core.form.chip-calendar.clear-all')}
              type="text"
              size="sm"
              color="primary"
              autoId={autoId ? autoId + '-clear-all' : undefined}
              disabled={!hasRemovable}
              onClick={() => {
                clear();
                focused.current?.focus();
              }}
            />
          </span>
        )}
        <span data-chip-calendar-done="">
          <SdButton
            title={t('core.form.chip-calendar.done')}
            color="primary"
            size="sm"
            type="fill"
            autoId={autoId ? autoId + '-done' : undefined}
            onClick={() => close(true)}
          />
        </span>
      </div>
    </CalendarPanel>
  );
  const toggleButton = editable && (
    <button
      type="button"
      className="sd-chip-calendar__open"
      data-chip-calendar-open=""
      data-autoid={autoId ? autoId + '-open' : undefined}
      aria-label={t('core.form.date.open-picker')}
      {...relationship}
      onClick={() => (active ? close(true) : open())}
    >
      <CalendarOutlined aria-hidden="true" />
    </button>
  );
  return (
    <ChipField
      kind="chip-calendar"
      options={props}
      field={field}
      id={id}
      values={sorted}
      text={format}
      focus={focus}
      blur={leave}
      remove={remove}
      clear={clear}
      locked={locked}
      message={message}
      preview={!active && preview && props.renderPreview ? () => props.renderPreview?.(days) : undefined}
      calendar={{
        open: !!active,
        show: open,
        name: (key) => fullDate.format(carrier(key) ?? undefined),
        toggle: toggleButton,
        panel,
      }}
    >
      {(folded, errorId, last) => (
        <input
          ref={trigger}
          id={id}
          className="sd-chip-field__editor sd-input__editor sd-chip-calendar__trigger"
          readOnly
          role="combobox"
          autoComplete="off"
          disabled={field.disabled}
          placeholder={days.length ? undefined : placeholder}
          aria-label={props['aria-label'] || (!props.label ? title : undefined)}
          aria-invalid={!!errorId}
          aria-describedby={errorId}
          aria-required={field.required}
          aria-disabled={field.readonly || undefined}
          data-autoid={autoId}
          data-disabled={field.disabled}
          data-required={field.required}
          data-empty={!days.length}
          data-count={days.length}
          data-folded={folded || !!days.length}
          data-value={sdSerializeDataValue(normalized)}
          data-error-message={field.errorMessage}
          {...relationship}
          onKeyDown={(e) => {
            if (!editable) return;
            if (['Enter', ' ', 'ArrowDown'].includes(e.key)) {
              e.preventDefault();
              open();
            } else if (days.length && ['ArrowLeft', 'Backspace'].includes(e.key)) {
              e.preventDefault();
              last();
            }
          }}
        />
      )}
    </ChipField>
  );
}
