import { useId, useImperativeHandle } from 'react';
import { ConfigProvider, Switch } from 'antd';
import { solidColor } from '../../../assets/theme.js';
import { useSdCore } from '../../../core/index.js';
import { sdIsEmpty, sdSerializeDataValue } from '../../../utilities/data-state/index.js';
import { fieldFlag } from '../../models/src/field-flag.js';
import { keepFocusOnLabelPress } from '../../models/src/label-press.js';
import { useSdFormControl } from '../../models/index.js';
import type { SdSwitchProps } from './switch.model.js';

const dimensions = {
  sm: { trackHeight: 16, trackMinWidth: 28, handleSize: 12, trackPadding: 2 },
  md: { trackHeight: 20, trackMinWidth: 36, handleSize: 16, trackPadding: 2 },
  lg: { trackHeight: 24, trackMinWidth: 44, handleSize: 20, trackPadding: 2 },
};

/** Controlled on/off choice with optional required validation. */
export function SdSwitch({ ref, ...props }: SdSwitchProps) {
  const { autoId, label, size = 'md' } = props;
  const color = props.color || 'primary';
  const model = 'model' in props ? props.model : false;
  const id = 'I' + useId();
  const {
    theme,
    i18n: { t },
  } = useSdCore();
  const track = solidColor(theme, color).background;
  const field = useSdFormControl<boolean>({
    ...props,
    model,
    name: props.name || id,
    disabled: fieldFlag(props.disabled),
    required: fieldFlag(props.required),
  });
  const error = fieldFlag(props.hideInlineError) ? undefined : field.visibleErrorMessage;
  useImperativeHandle(ref, () => ({
    formControl: field,
    connectorState: field,
    errorMessage: field.errorMessage,
    visibleErrorMessage: error,
  }));

  return (
    <div className={`sd-switch sd-c-${color}`} data-size={size} onMouseDown={keepFocusOnLabelPress}>
      {field.isViewed ? (
        <>
          {label && <div className="sd-view-label">{label}</div>}
          <div className="sd-view-value">{t(model ? 'core.form.switch.on' : 'core.form.switch.off')}</div>
        </>
      ) : (
        <>
          <div className="sd-switch__row" onBlur={field.markAsTouched}>
            <ConfigProvider
              theme={{
                components: {
                  Switch: {
                    ...dimensions[size],
                    colorPrimary: track,
                    colorPrimaryHover: track,
                  },
                },
              }}
            >
              <Switch
                id={id}
                checked={!!model}
                disabled={field.disabled}
                size="medium"
                aria-label={props['aria-label'] || (!label ? field.name : undefined)}
                aria-invalid={!!field.visibleErrorMessage}
                aria-describedby={error ? id + '-error' : undefined}
                data-autoid={autoId ? 'forms-switch-' + autoId : undefined}
                data-required={field.required}
                data-disabled={field.disabled}
                data-empty={sdIsEmpty(model)}
                data-value={sdSerializeDataValue(model)}
                onChange={(checked) => {
                  if (field.disabled || checked === model) return;
                  field.markAsDirty();
                  props.onModelChange?.(checked);
                  props.onSdChange?.(checked);
                }}
              />
            </ConfigProvider>
            {label && (
              <label htmlFor={id}>
                {label}
                {field.required && <span aria-hidden="true"> *</span>}
              </label>
            )}
          </div>
          {error && (
            <div id={id + '-error'} role="alert" className="sd-switch__error">
              {error}
            </div>
          )}
        </>
      )}
    </div>
  );
}
