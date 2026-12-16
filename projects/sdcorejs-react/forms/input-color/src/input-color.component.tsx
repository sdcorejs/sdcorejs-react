import { useImperativeHandle, useRef } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { SdInput, type SdInputRef } from '../../input/index.js';
import { fieldFlag } from '../../models/src/field-flag.js';
import { sdViewedTransform } from '../../models/index.js';
import type { SdInputColorProps } from './input-color.types.js';

export const SD_INPUT_COLOR_HEX_PATTERN = '^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$';
const hex = new RegExp(SD_INPUT_COLOR_HEX_PATTERN);

/** HEX editor with a native six-digit picker and alpha-aware swatch. */
export function SdInputColor({ ref, onModelChange, onSdChange, ...props }: SdInputColorProps) {
  const { t } = useSdI18n();
  const { model } = props;
  const editor = useRef<SdInputRef>(null);
  const picker = useRef<HTMLInputElement>(null);
  const editable =
    !fieldFlag(props.disabled) && !fieldFlag(props.readonly) && sdViewedTransform(props.viewed) !== true;
  const valid = model && hex.test(model);
  const swatchColor = valid ? model : 'transparent';
  const pickerSafeValue = valid
    ? model.length === 4
      ? model.replace(/[a-f0-9]/gi, '$&$&')
      : model.slice(0, 7)
    : '#000000';
  function change(value: string | null) {
    const next = value || null;
    if (!editable || model === next) return;
    editor.current?.formControl.markAsDirty();
    onModelChange?.(next);
    onSdChange?.(next);
  }
  function openPicker() {
    if (editable) picker.current?.click();
  }
  useImperativeHandle(ref, () => ({
    hexPattern: SD_INPUT_COLOR_HEX_PATTERN,
    get isViewed() {
      return editor.current?.formControl.isViewed ?? false;
    },
    get isInline() {
      return editor.current?.formControl.isInline ?? false;
    },
    swatchColor,
    pickerSafeValue,
    openPicker,
    clear(event) {
      event?.stopPropagation();
      if (!fieldFlag(props.required) && model) change(null);
    },
  }));
  const pickerLabel = t('core.module.layout.context.choose-title', {
    label: props.label || props['aria-label'] || t('core.validator.hex-color.name'),
  });
  return (
    <SdInput
      {...props}
      ref={editor}
      name={props.name ?? ''}
      placeholder={props.placeholder ?? '#RRGGBB'}
      pattern={SD_INPUT_COLOR_HEX_PATTERN}
      patternErrorMessage={t('core.validator.hex-color.error')}
      onModelChange={change}
      prefix={
        <>
          <button
            type="button"
            className={
              valid ? 'sd-input-color__swatch' : 'sd-input-color__swatch sd-input-color__swatch--empty'
            }
            title={pickerLabel}
            aria-label={pickerLabel}
            disabled={!editable}
            style={{ backgroundColor: valid ? model : undefined }}
            onClick={openPicker}
          />
          <input
            hidden
            aria-hidden="true"
            tabIndex={-1}
            type="color"
            ref={picker}
            disabled={!editable}
            value={pickerSafeValue}
            onChange={(event) => change(event.currentTarget.value)}
          />
        </>
      }
    />
  );
}
