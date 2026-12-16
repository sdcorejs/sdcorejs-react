import { useId, useRef, useState, useImperativeHandle, useMemo } from 'react';
import { CalendarOutlined } from '@ant-design/icons';
import { useSdI18n } from '../../../core/index.js';
import { SdModal } from '../../../components/modal/index.js';
import { SdButton } from '../../../components/button/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { useSdFormControl } from '../../models/index.js';
import { boundary, display } from '../../date/src/date-adapter.js';
import { chipFlag, ChipField, mayRemove, useChipLabels } from '../../chip/src/chip-field.js';
import { MonthGrid } from './month-grid.js';
import { calendarDays, carrier, dayKey, firstDay, wireDays } from './chip-calendar.adapter.js';
import type { SdChipCalendarModel, SdChipCalendarProps } from './chip-calendar.types.js';

/** Multiple calendar days. Each valid toggle commits immediately, including while the dialog is open. */
export function SdChipCalendar({ ref, ...props }: SdChipCalendarProps) {
  const { model, transform, removable, displayFormat } = props;
  const clearable = chipFlag(props.clearable);
  const required = chipFlag(props.required);
  const disabled = chipFlag(props.disabled);
  const { t } = useSdI18n();
  const dates = useSdDateTime();
  const generated = useId();
  const id = props.id || 'CC' + generated;
  const focused = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const days = useMemo(() => calendarDays(model, dates), [model, dates]);
  const sorted = useMemo(() => [...days].sort(), [days]);
  const chosen = useMemo(() => new Set(days), [days]);
  const serialized = useMemo(() => wireDays(days, dates, transform), [days, dates, transform]);
  const { max, full, requiredMessage, validationError } = useChipLabels('chip-calendar', days.length, props);
  const field = useSdFormControl<SdChipCalendarModel>({
    ...props,
    name: props.name || id,
    disabled,
    required,
    model: serialized,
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
  const format = (key: string) => display(carrier(key), displayFormat || 'dd/MM/yyyy');
  const canRemove = (key: string) => mayRemove(key, removable);
  const focus = () => trigger.current?.focus();
  function locked() {
    announce(t('core.form.chip-calendar.locked'));
  }
  function open() {
    if (!editable || active) return;
    const start = firstDay(days, dates.today(), boundary(props.startAt, dates));
    setActive(min && start < min ? min : end && start > end ? end : start);
  }
  function close() {
    if (!active) return;
    setActive(null);
    field.markAsTouched();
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
    formControl: field,
    isOpen: !!active,
    focus,
    open,
    close,
    remove,
    clear,
    onSelectDate: toggle,
  }));
  const placeholder = props.placeholder || t('core.form.chip-calendar.placeholder');
  const title = props.label || props['aria-label'] || placeholder;
  const count = t('core.form.chip-calendar.selected-count', { count: days.length });
  return (
    <>
      <ChipField
        kind="chip-calendar"
        options={props}
        field={field}
        id={id}
        values={sorted}
        text={format}
        focus={focus}
        remove={remove}
        clear={clear}
        locked={locked}
        message={message}
      >
        {(_folded, errorId, last) => (
          <button
            type="button"
            ref={trigger}
            id={id}
            className="sd-chip-calendar__trigger"
            data-autoid={props.autoId}
            aria-label={props['aria-label'] || (!props.label ? title : undefined)}
            aria-haspopup="dialog"
            aria-expanded={!!active}
            aria-invalid={!!errorId}
            aria-describedby={errorId}
            disabled={field.disabled}
            aria-disabled={field.readonly}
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
            onClick={open}
          >
            {!days.length && <span>{placeholder}</span>}
            <CalendarOutlined aria-hidden="true" />
          </button>
        )}
      </ChipField>
      {editable && (
        <SdModal
          open={!!active}
          onOpenChange={(v) => {
            if (!v) close();
          }}
          onSdClosed={focus}
          title={t('core.form.chip-calendar.dialog-label') + ' · ' + title}
          enableBackdropClose
          initialFocusRef={focused}
          width="400px"
        >
          {active && (
            <div className="sd-month">
              <div role="status">
                {count} ·{' '}
                {max > 0
                  ? t('core.form.chip-calendar.max-count', { max })
                  : t('core.form.chip-calendar.no-limit')}
                {full && <div>{t('core.form.chip-calendar.full', { max })}</div>}
              </div>
              <MonthGrid
                focused={focused}
                active={active}
                setActive={setActive}
                today={dates.today()}
                chosen={chosen}
                min={min}
                max={end}
                allowed={allowed}
                select={toggle}
              />
              <div className="sd-month__footer">
                {clearable && (
                  <SdButton
                    title={t('core.form.chip-calendar.clear-all')}
                    disabled={!days.some(canRemove)}
                    onClick={clear}
                  />
                )}
                <SdButton
                  title={t('core.form.chip-calendar.done')}
                  color="primary"
                  type="fill"
                  onClick={close}
                />
              </div>
            </div>
          )}
        </SdModal>
      )}
    </>
  );
}
