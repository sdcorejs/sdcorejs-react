import { useId, useImperativeHandle } from 'react';
import { Checkbox, ConfigProvider } from 'antd';
import { solidColor } from '../../../assets/theme.js';
import { useSdCore } from '../../../core/index.js';
import { sdIsEmpty, sdSerializeDataValue } from '../../../utilities/data-state/index.js';
import { keepFocusOnLabelPress } from '../../models/src/label-press.js';
import { useSdFormControl } from '../../models/index.js';
import type { SdCheckboxProps } from './checkbox.model.js';

const dimensions = {
  sm: { controlInteractiveSize: 14, borderRadiusSM: 4 },
  md: { controlInteractiveSize: 16, borderRadiusSM: 4 },
  lg: { controlInteractiveSize: 20, borderRadiusSM: 4 },
};

/** Toggle a controlled value. Inline errors become visible on touch. */
export function SdCheckbox({ ref, ...props }: SdCheckboxProps) {
  const { model, label, size = 'md' } = props;
  const color = props.color || 'primary';
  const {
    theme,
    i18n: { t },
  } = useSdCore();
  const box = solidColor(theme, color);
  const id = 'I' + useId();
  const autoId = props.autoId ? 'forms-checkbox-' + props.autoId : undefined;
  const disabled = props.disabled != null && props.disabled !== false && props.disabled !== 'false';
  const field = useSdFormControl({ ...props, disabled, name: props.name || id });
  const error = field.touched ? field.errorMessage : undefined;
  useImperativeHandle(ref, () => ({ id, autoId, isViewed: field.isViewed, formControl: field }));

  return (
    <div className={`sd-checkbox sd-c-${color}`} data-size={size} onMouseDown={keepFocusOnLabelPress}>
      {field.isViewed ? (
        <>
          {label && <div className="sd-view-label">{label}</div>}
          <div className="sd-view-value">
            {t(model ? 'core.form.checkbox.checked' : 'core.form.checkbox.unchecked')}
          </div>
        </>
      ) : (
        <>
          <ConfigProvider
            theme={{
              components: {
                Checkbox: {
                  ...dimensions[size],
                  colorPrimary: box.background,
                  colorPrimaryHover: box.background,
                  colorWhite: box.color,
                },
              },
            }}
          >
            <Checkbox
              id={id}
              name={field.name}
              checked={!!model}
              disabled={field.disabled}
              skipGroup
              classNames={{
                root: 'sd-checkbox__control',
                icon: 'sd-checkbox__box',
                label: 'sd-checkbox__text',
              }}
              aria-label={props['aria-label'] || (!label ? field.name : undefined)}
              aria-invalid={!!error}
              aria-describedby={error ? id + '-error' : undefined}
              data-autoid={autoId}
              data-disabled={field.disabled}
              data-empty={sdIsEmpty(model)}
              data-value={sdSerializeDataValue(model)}
              onBlur={field.markAsTouched}
              onChange={({ target: { checked } }) => {
                if (field.disabled || Object.is(model, checked)) return;
                field.markAsDirty();
                props.onModelChange?.(checked);
                props.onSdChange?.(checked);
              }}
            >
              {label}
            </Checkbox>
          </ConfigProvider>
          {error && (
            <div className="sd-checkbox__error" id={id + '-error'} role="alert">
              {error}
            </div>
          )}
        </>
      )}
    </div>
  );
}
