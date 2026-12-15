import { useId, useImperativeHandle } from 'react';
import { Checkbox, ConfigProvider } from 'antd';
import { useSdCore } from '../../../core/index.js';
import { sdIsEmpty, sdSerializeDataValue } from '../../../utilities/data-state/index.js';
import { useSdFormControl } from '../../models/index.js';
import type { SdCheckboxProps } from './checkbox.model.js';

const dimensions = {
  sm: { controlInteractiveSize: 14, borderRadiusSM: 3, gap: 2 },
  md: { controlInteractiveSize: 18, borderRadiusSM: 4, gap: 4 },
  lg: { controlInteractiveSize: 22, borderRadiusSM: 5, gap: 6 },
};

/** Toggle a controlled value. Inline errors become visible on touch. */
export function SdCheckbox({ ref, ...props }: SdCheckboxProps) {
  const { model, autoId, label, size = 'md' } = props;
  const color = props.color || 'primary';
  const {
    theme: { tokens },
    i18n: { t },
  } = useSdCore();
  const id = 'I' + useId();
  const field = useSdFormControl({ ...props, name: props.name || id });
  const error = field.touched ? field.errorMessage : undefined;
  useImperativeHandle(ref, () => ({ formControl: field }));
  const { gap, ...box } = dimensions[size];

  return (
    <div className={`sd-checkbox sd-c-${color}`} data-size={size}>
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
                  ...box,
                  colorPrimary: tokens[color],
                  colorPrimaryHover: tokens[color],
                  colorWhite: tokens[`${color}Contrast`],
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
              styles={{ label: { paddingInlineStart: gap } }}
              classNames={{ root: 'sd-checkbox__control' }}
              aria-label={props['aria-label'] || (!label ? field.name : undefined)}
              aria-invalid={!!error}
              aria-describedby={error ? id + '-error' : undefined}
              data-autoid={autoId ? 'forms-checkbox-' + autoId : undefined}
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
