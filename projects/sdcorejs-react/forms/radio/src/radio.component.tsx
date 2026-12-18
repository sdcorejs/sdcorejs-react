import { useId, useImperativeHandle } from 'react';
import { ConfigProvider, Radio } from 'antd';
import { EMPTY_STR } from '@sdcorejs/utils/constants';
import { ValidationUtilities } from '@sdcorejs/utils/fns';
import { solidColor } from '../../../assets/theme.js';
import { useSdCore } from '../../../core/index.js';
import { sdIsEmpty, sdSerializeDataValue } from '../../../utilities/data-state/index.js';
import { fieldFlag } from '../../models/src/field-flag.js';
import { keepFocusOnLabelPress } from '../../models/src/label-press.js';
import { useSdFormControl } from '../../models/index.js';
import type { SdRadioProps, SdRadioRef, SdRadioValue } from './radio.model.js';

function getField(item: object, key: string): unknown {
  return Reflect.get(item, key);
}

function isKey(value: unknown): value is NonNullable<SdRadioValue> {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
}

/** Controlled single selection with exact editing keys and string-compatible lookup. */
export function SdRadio<T extends object>({ ref, ...props }: SdRadioProps<T>) {
  const { autoId, model, valueField, displayField, label, placeholder, hyperlink } = props;
  const color = props.color || 'primary';
  const id = 'I' + useId();
  const labelId = id + '-label';
  const errorId = id + '-error';
  const automationId = autoId ? 'forms-radio-' + autoId : undefined;
  const {
    theme,
    i18n: { t },
  } = useSdCore();
  const mark = solidColor(theme, color).background;
  const field = useSdFormControl<SdRadioValue>({
    ...props,
    name: props.name || id,
    disabled: fieldFlag(props.disabled),
    required: fieldFlag(props.required),
    requiredMessage: t('core.form.radio.required'),
  });
  const items: readonly T[] = Array.isArray(props.items) ? props.items : [];
  const findItem = (value: SdRadioValue) =>
    items.find((item) => item && getField(item, valueField)?.toString() === value?.toString());
  const match = findItem(model);
  const viewedText = match ? String(getField(match, displayField) ?? '') : '';
  const error = field.touched ? field.errorMessage : undefined;
  const visibleError = error ? (field.required && sdIsEmpty(model) ? 'required' : 'inlineError') : undefined;
  useImperativeHandle(ref, (): SdRadioRef<T> => ({
    id,
    labelId,
    errorId,
    autoId: automationId,
    isViewed: field.isViewed,
    visibleError,
    formControl: field,
    normalizedItems: items,
    viewedText,
    reValidate: field.reValidate,
  }));
  const hostClass = `sd-radio sd-c-${color}`;

  if (field.isViewed) {
    const text = viewedText || placeholder || EMPTY_STR;
    const link =
      hyperlink && ValidationUtilities.isUrl(hyperlink, { allowRelative: true }) ? hyperlink : undefined;
    const external = link && ValidationUtilities.isUrl(link);
    return (
      <div className={hostClass}>
        {label && <div className="sd-view-label">{label}</div>}
        {link ? (
          <a
            href={link}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
          >
            {text}
          </a>
        ) : (
          <div className="sd-view-value">{text}</div>
        )}
      </div>
    );
  }

  const column = props.display === 'column';
  function change(value: unknown) {
    if (!isKey(value) || field.disabled || value === model) return;
    field.markAsDirty();
    props.onModelChange?.(value);
    props.onSdChange?.(value);
    props.onSdSelection?.({ value, item: findItem(value) });
  }

  return (
    <div className={hostClass} onMouseDown={keepFocusOnLabelPress}>
      {label && (
        <div className="sd-field-legend" id={labelId}>
          {label}
          {field.required && (
            <span className="sd-label__required" aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </div>
      )}
      <ConfigProvider theme={{ components: { Radio: { colorPrimary: mark, colorPrimaryHover: mark } } }}>
        <Radio.Group
          id={id}
          name={id}
          disabled={field.disabled}
          value={model ?? null}
          className={column ? 'c-radio-group-column' : 'c-radio-group-row'}
          orientation={column ? 'vertical' : 'horizontal'}
          aria-labelledby={label ? labelId : undefined}
          aria-label={!label ? props['aria-label'] || placeholder || field.name : undefined}
          aria-required={field.required}
          aria-invalid={!!field.visibleErrorMessage}
          aria-describedby={error ? errorId : undefined}
          data-autoid={automationId}
          data-disabled={field.disabled}
          data-required={field.required}
          data-empty={sdIsEmpty(model)}
          data-value={sdSerializeDataValue(model)}
          onBlur={(event) => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget))
              field.markAsTouched();
          }}
          onChange={(event) => change(event.target.value)}
        >
          {items.map((item) => {
            const key = item && getField(item, valueField);
            return isKey(key) ? (
              <Radio key={typeof key + ':' + key} value={key}>
                {String(getField(item, displayField) ?? '')}
              </Radio>
            ) : null;
          })}
        </Radio.Group>
      </ConfigProvider>
      {props.suffix}
      {error && (
        <div id={errorId} className="sd-radio__error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
