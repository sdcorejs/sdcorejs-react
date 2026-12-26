import { useImperativeHandle, useRef, type KeyboardEventHandler, type ReactNode, type Ref } from 'react';
import { GlyphSearch, GlyphX } from '../../../components/icon/src/lucide.js';
import { useSdI18n } from '../../../core/index.js';

export type SdSearchFieldSize = 'xs' | 'sm' | 'md';
export interface SdSearchFieldProps {
  ref?: Ref<HTMLInputElement>;
  ariaLabel: string;
  id?: string;
  name?: string;
  autoId?: string;
  model: string;
  size?: SdSearchFieldSize;
  disabled?: boolean;
  clearable?: boolean;
  clearLabel?: string;
  placeholder?: string;
  end?: ReactNode;
  onModelChange?: (text: string) => void;
  /** The owner decides whether to replace the query. */
  onCleared?: () => void;
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
}

/** A controlled search frame for filters. The host owns query timing and keyboard policy. */
export function SdSearchField({
  ref,
  ariaLabel,
  id,
  name,
  autoId,
  model,
  size = 'md',
  disabled = false,
  clearable = false,
  clearLabel,
  placeholder,
  end,
  onModelChange,
  onCleared,
  onKeyDown,
}: SdSearchFieldProps) {
  const { t } = useSdI18n();
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => input.current!, []);
  return (
    <div
      className="sd-search-field"
      data-size={size}
      data-disabled={disabled}
      onClick={(e) => {
        if (
          disabled ||
          !(e.target instanceof Element) ||
          e.target.closest('input, button, a, [data-sd-search-end]')
        )
          return;
        input.current?.focus();
      }}
    >
      <GlyphSearch className="sd-search-field__icon" aria-hidden="true" />
      <input
        ref={input}
        id={id}
        name={name}
        type="text"
        value={model}
        aria-label={ariaLabel}
        autoComplete="off"
        disabled={disabled}
        data-autoid={autoId}
        placeholder={placeholder}
        onKeyDown={onKeyDown}
        onChange={(e) => {
          if (!disabled) onModelChange?.(e.currentTarget.value);
        }}
      />
      {clearable && model !== '' && (
        <button
          type="button"
          disabled={disabled}
          className="sd-search-field__clear"
          data-autoid={autoId ? autoId + '-clear' : undefined}
          aria-label={clearLabel || t('core.form.search-field.clear')}
          onClick={() => {
            onCleared?.();
            // The button goes away with the text and would take the focus along.
            input.current?.focus();
          }}
        >
          <GlyphX aria-hidden="true" />
        </button>
      )}
      {end != null && <span data-sd-search-end="">{end}</span>}
    </div>
  );
}
