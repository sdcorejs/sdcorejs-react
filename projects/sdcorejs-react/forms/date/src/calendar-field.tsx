import type { RefObject, ReactNode } from 'react';
import { CalendarOutlined, CloseOutlined } from '@ant-design/icons';
import { Input, type InputRef } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import { SdModal, type SdModalRef } from '../../../components/modal/index.js';
import { SdButton } from '../../../components/button/index.js';
import { sdSerializeDataValue } from '../../../utilities/data-state/index.js';
import { FieldLabel } from '../../label/src/label.component.js';
import { inputSizes, safeViewLink } from '../../input/src/input.adapter.js';
import type { SdFormControl } from '../../models/index.js';
import type { SdDateProps } from './date.component.js';

type CalendarFieldProps = {
  options: Omit<SdDateProps, 'ref'>;
  field: SdFormControl;
  id: string;
  base: string;
  text: string;
  placeholder: string;
  prefix?: ReactNode;
  input: RefObject<InputRef | null>;
  type: (value: string, start: number, insert: boolean) => void;
  clear: () => void;
  open: () => void;
  finish: () => void;
} & (
  | {
      kind: 'date';
      trigger: RefObject<HTMLButtonElement | null>;
      day: Date | null;
      panel: ReactNode;
      panelId: string;
      close: () => void;
    }
  | {
      kind: 'datetime';
      modal: RefObject<SdModalRef | null>;
      step?: number;
      min: string;
      max: string;
      selected: string;
      pickerValue: Date | null;
      pickerError?: string;
      now?: () => void;
      select: (value: string) => void;
      commit: (value: Date) => void;
    }
);

/** Both calendars share an editable text field. Only the time editor needs a confirmation dialog. */
export function CalendarField(params: CalendarFieldProps) {
  const {
    options: props,
    field,
    kind,
    id,
    base,
    text,
    placeholder,
    prefix,
    input,
    type,
    clear,
    open,
    finish,
  } = params;
  const panelId = params.kind === 'date' && params.panel ? params.panelId : undefined;
  const { label, helperText, model, autoId, size = 'md' } = props;
  const { t } = useSdI18n();
  const { required, isInline, isViewed, readonly, disabled, visibleErrorMessage: error } = field;
  const editable = !disabled && !readonly && !isViewed;
  const hint = error ? id + '-error' : helperText ? id + '-hint' : undefined;
  const name = props['aria-label'] || label || props.placeholder || field.name;
  const link = safeViewLink(props.hyperlink);
  function view() {
    const rendered = props.renderView ? props.renderView(model, base) : base || '--';
    return link ? <a href={link}>{rendered}</a> : rendered;
  }
  const inline = params.kind === 'date' && isInline;
  const caption =
    props.renderLabel && (inline || isViewed || props.labelPlacement === 'top')
      ? props.renderLabel(label)
      : label;
  if (isViewed || (inline && readonly)) {
    return (
      <div className={'sd-input sd-' + kind}>
        {caption && <span className="sd-input__label">{caption}</span>}
        {view()}
      </div>
    );
  }
  const floating = !!label && props.labelPlacement !== 'top' && !isInline;
  const pickerTitle = t(kind === 'date' ? 'core.form.date.open-picker' : 'core.form.datetime.open-picker');
  const auto = autoId ? 'forms-' + kind + '-' + autoId : undefined;
  const data = {
    'data-autoid': auto,
    'data-disabled': disabled,
    'data-invalid': field.invalid,
    'data-empty': !base,
    'data-value': sdSerializeDataValue(params.kind === 'date' ? params.day : field.value),
    'data-required': required,
    'data-error-message': params.kind === 'date' ? field.errorMessage : error,
  };
  const details = (error || helperText) && (
    <div className="sd-input__details">
      <span
        role={error ? 'alert' : undefined}
        className={error ? (props.hideInlineError ? 'sd-input__hidden' : 'sd-input__error') : undefined}
        id={hint}
      >
        {error || helperText}
      </span>
    </div>
  );
  if (inline) {
    const { trigger, panel, close } = params;
    const display = id + '-view';
    return (
      <div
        className="sd-input sd-date"
        data-size={size}
        data-inline="true"
        onBlur={(event) => {
          if (!panelId && !event.currentTarget.contains(event.relatedTarget)) field.markAsTouched();
        }}
      >
        <div className="sd-input__control sd-input__inline">
          {prefix}
          <div className="sd-date__face">
            {caption && <span className="sd-date__caption">{caption}</span>}
            <div id={display} className="sd-date__view">
              {view()}
            </div>
            <button
              type="button"
              ref={trigger}
              disabled={disabled}
              id={id}
              className="sd-date__edit"
              aria-label={t('core.component.form-builder.value-box.edit') + ' ' + name}
              aria-describedby={hint ? display + ' ' + hint : display}
              aria-invalid={!!error}
              aria-haspopup="dialog"
              aria-controls={panelId}
              aria-expanded={!!panelId}
              aria-busy={field.pending || undefined}
              {...data}
              onClick={panelId ? close : open}
              onFocus={props.onSdFocus}
            >
              <CalendarOutlined aria-hidden="true" />
            </button>
          </div>
          {editable && props.clearable && !required && base && (
            <button
              type="button"
              className="sd-input__clear"
              aria-label={t('core.form.select.clear')}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                clear();
                trigger.current?.focus();
              }}
            >
              <CloseOutlined aria-hidden="true" />
            </button>
          )}
          <input type="hidden" name={field.name} value={base} disabled={disabled} />
        </div>
        {details}
        {panel}
      </div>
    );
  }
  return (
    <div className={'sd-input sd-' + kind} data-size={size} data-inline={isInline}>
      <div
        className="sd-input__field"
        data-floating={floating && !!label}
        data-raised={!!text || !!props.placeholder || props.floatLabel === 'always' || !!prefix}
      >
        {props.renderLabel && props.labelPlacement === 'top' ? (
          <label htmlFor={id} className="sd-input__label">
            {caption}
          </label>
        ) : (
          label && <FieldLabel label={label} id={id} required={required} top={!isInline && !floating} />
        )}
        <Input
          ref={input}
          id={id}
          name={field.name}
          value={text}
          autoComplete="off"
          inputMode={kind === 'date' ? 'numeric' : 'text'}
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
          placeholder={props.placeholder || placeholder}
          status={error ? 'error' : undefined}
          aria-label={props['aria-label'] || (!label ? name : undefined)}
          aria-haspopup="dialog"
          aria-controls={panelId}
          aria-keyshortcuts="Alt+ArrowDown"
          aria-invalid={!!error}
          aria-describedby={hint}
          aria-busy={field.pending || undefined}
          {...data}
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
          prefix={prefix}
          suffix={
            <>
              {editable && props.clearable && !required && (!!base || !!text) && (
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
                aria-expanded={params.kind === 'date' ? !!panelId : undefined}
                aria-controls={panelId}
                onClick={params.kind === 'date' && params.panel ? params.close : open}
              >
                <CalendarOutlined aria-hidden="true" />
              </button>
            </>
          }
        />
      </div>
      {details}
      {editable && (params.kind === 'date' ? params.panel : <TimeDialog {...params} name={name} />)}
    </div>
  );
}

function TimeDialog({
  modal,
  input,
  field,
  step,
  min,
  max,
  selected,
  pickerValue,
  pickerError,
  now,
  select,
  commit,
  name,
}: Extract<CalendarFieldProps, { kind: 'datetime' }> & { name: string }) {
  const { t } = useSdI18n();
  return (
    <SdModal
      ref={modal}
      title={t('core.form.datetime.open-picker') + ' · ' + name}
      enableBackdropClose
      width="360px"
      onSdClosed={() => input.current?.focus()}
    >
      <div className="sd-date__picker">
        <input
          type="datetime-local"
          step={step}
          aria-label={name}
          value={selected}
          min={min}
          max={max}
          aria-invalid={!!pickerError}
          onChange={(e) => select(e.target.value)}
        />
        {now && <SdButton title={t('core.form.datetime.now')} onClick={now} />}
        <SdButton
          title={t('core.form.datetime.confirm')}
          type="fill"
          color="primary"
          disabled={!pickerValue || !!pickerError}
          onClick={() => {
            if (pickerValue && !pickerError) {
              field.markAsTouched();
              commit(pickerValue);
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
  );
}
