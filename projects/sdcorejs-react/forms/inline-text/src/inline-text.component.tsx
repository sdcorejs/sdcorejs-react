import { useImperativeHandle, useRef, useState, type ComponentPropsWithRef } from 'react';
import { GlyphPencil, GlyphX } from '../../../components/icon/src/lucide.js';
import { useSdI18n } from '../../../core/index.js';
import type { SdInlineTextProps } from './inline-text.types.js';

interface InlineEditorProps extends Pick<SdInlineTextProps, 'minSize' | 'clearable' | 'state' | 'chrome'> {
  editor: ComponentPropsWithRef<'input'> & { value: string; 'data-autoid'?: string };
  clear: () => void;
}

/** Internal surface shared with SdInput. The owner handles validation and masking. */
export function InlineEditor({
  editor,
  clear,
  minSize = 2,
  clearable = true,
  state = 'auto',
  chrome = 'standalone',
}: InlineEditorProps) {
  const [focused, focus] = useState(false);
  const { t } = useSdI18n();
  const { value, placeholder = '', disabled, readOnly } = editor;
  const effective = state !== 'auto' ? state : focused ? 'focus' : value ? 'active' : 'pending';
  const floor = Number.isFinite(minSize) ? Math.max(1, Math.trunc(minSize)) : 2;
  return (
    <span className={'sd-inline-text sd-inline-text--' + chrome} data-state={effective}>
      <input
        {...editor}
        className="sd-inline-text__input"
        size={Math.max(floor, (value || placeholder).length)}
        aria-invalid={effective === 'error' || editor['aria-invalid'] || undefined}
        onFocus={(e) => {
          focus(true);
          editor.onFocus?.(e);
        }}
        onBlur={(e) => {
          focus(false);
          editor.onBlur?.(e);
        }}
      />
      {chrome === 'standalone' && !focused && !disabled && !readOnly && (
        <GlyphPencil className="sd-inline-text__hint" aria-hidden="true" />
      )}
      {clearable && !!value && !disabled && !readOnly && (
        <button
          type="button"
          className="sd-inline-text__clear"
          aria-label={t('core.form.select.clear')}
          onMouseDown={(e) => e.preventDefault()}
          // Delay Enter activation until keyup so restoring input focus cannot confirm an empty edit.
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault();
          }}
          onKeyUp={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.currentTarget.click();
            }
          }}
          onClick={(e) => {
            e.stopPropagation();
            clear();
          }}
        >
          <GlyphX aria-hidden="true" />
        </button>
      )}
    </span>
  );
}

/** Content-sized controlled text input for in-place edits and chips. */
export function SdInlineText({ ref, control, ...props }: SdInlineTextProps) {
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle(
    ref,
    () => ({ focus: () => input.current?.focus(), blur: () => input.current?.blur() }),
    [],
  );
  const value = (control ? control.value : props.value) ?? '';
  const disabled = props.disabled || control?.disabled;
  const readOnly = props.readonly || control?.readonly;
  function change(text: string) {
    if (disabled || readOnly || text === value) return;
    if (control) control.setValue(text);
    else props.onValueChange?.(text);
  }
  return (
    <InlineEditor
      chrome={props.chrome}
      state={props.state}
      clearable={props.clearable}
      minSize={props.minSize}
      clear={() => {
        change('');
        props.onCleared?.();
        input.current?.focus();
      }}
      editor={{
        ref: input,
        type: 'text',
        id: props.id,
        name: props.name,
        value,
        disabled,
        readOnly,
        placeholder: props.placeholder,
        autoFocus: props.autofocus,
        'aria-label': props['aria-label'] || (!props.id ? props.placeholder || props.name : undefined),
        'aria-describedby': props['aria-describedby'],
        'data-autoid': props.autoId,
        onChange: (e) => change(e.currentTarget.value),
        onFocus: (e) => props.onSdFocus?.(e.nativeEvent),
        onBlur: (e) => props.onSdBlur?.(e.nativeEvent),
        onKeyUp: (e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) props.onKeyupEnter?.();
        },
        onKeyDown: (e) => {
          if (e.key === 'Escape') props.onKeydownEscape?.();
          props.onSdKeydown?.(e.nativeEvent);
        },
        onPaste: (e) => props.onSdPaste?.(e.nativeEvent),
        onCompositionStart: (e) => props.onSdCompositionStart?.(e.nativeEvent),
        onCompositionEnd: (e) => props.onSdCompositionEnd?.(e.nativeEvent),
      }}
    />
  );
}
