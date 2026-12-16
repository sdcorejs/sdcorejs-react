import { fieldFlag } from '../../models/src/field-flag.js';
import { InlineCalendar } from './inline-calendar.js';
import type { RefObject, ReactNode } from 'react';
import { CalendarOutlined, CloseOutlined, ExclamationCircleFilled } from '@ant-design/icons';
import { Input, type InputRef } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import { sdSerializeDataValue } from '../../../utilities/data-state/index.js';
import { FieldLabel } from '../../label/src/label.component.js';
import { inputSizes, safeViewLink } from '../../input/src/input.adapter.js';
import type { SdFormControl } from '../../models/index.js';
import type { SdDateProps } from './date.component.js';

export function calendarFlags(
  options: Pick<SdDateProps, 'disabled' | 'required' | 'hideInlineError' | 'clearable'>,
) {
  return {
    disabled: fieldFlag(options.disabled),
    required: fieldFlag(options.required),
    clearable: fieldFlag(options.clearable),
    hideInlineError: fieldFlag(options.hideInlineError),
  };
}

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
  trigger: RefObject<HTMLButtonElement | null>;
  panel: ReactNode;
  panelId: string;
  close: () => void;
} & ({ kind: 'date'; day: Date | null } | { kind: 'datetime' });

/** The single-day and datetime fields share the input and inline edit action. */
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
  const panelId = params.panel ? params.panelId : undefined;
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

  const caption =
    props.renderLabel && (isInline || isViewed || props.labelPlacement === 'top')
      ? props.renderLabel(label)
      : label;
  if (isViewed || (isInline && readonly)) {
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
    'data-value': sdSerializeDataValue(params.kind === 'date' ? params.day : base),
    'data-required': required,
    'data-error-message': field.errorMessage,
  };
  const indicator = error && props.hideInlineError && (
    <span className="sd-input__error" aria-hidden="true" title={error}>
      <ExclamationCircleFilled />
    </span>
  );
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
  if (isInline) {
    const { trigger, panel, close } = params;
    return (
      <div
        className={'sd-input sd-' + kind}
        data-size={size}
        data-inline="true"
        onBlur={(event) => {
          if (!panelId && !event.currentTarget.contains(event.relatedTarget)) field.markAsTouched();
        }}
      >
        <div className="sd-input__control sd-input__inline">
          {prefix}
          <InlineCalendar
            id={id}
            label={name}
            caption={caption}
            hint={hint}
            ref={trigger}
            disabled={disabled}
            aria-invalid={!!error}
            aria-controls={panelId}
            aria-expanded={!!panelId}
            aria-busy={field.pending || undefined}
            {...data}
            onClick={panelId ? close : open}
            onFocus={props.onSdFocus}
          >
            {view()}
          </InlineCalendar>
          {indicator}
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
          variant={(props.appearance ?? props.form?.appearance) === 'fill' ? 'filled' : 'outlined'}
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
              {indicator}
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
                aria-expanded={!!panelId}
                aria-controls={panelId}
                onClick={params.panel ? params.close : open}
              >
                <CalendarOutlined aria-hidden="true" />
              </button>
            </>
          }
        />
      </div>
      {details}
      {editable && params.panel}
    </div>
  );
}
