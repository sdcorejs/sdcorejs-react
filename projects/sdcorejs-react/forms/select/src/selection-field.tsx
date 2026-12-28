import { fieldFlag } from '../../models/src/field-flag.js';
import { FieldLabel } from '../../label/src/label.component.js';
import { useLayoutEffect, useRef } from 'react';
import type { CompositionEventHandler, KeyboardEventHandler, ReactNode } from 'react';
import { Tooltip } from 'antd';
import { GlyphCircleAlert, GlyphPencil, GlyphX } from '../../../components/icon/src/lucide.js';
import { themeStyle } from '../../../assets/theme.js';
import { useSdCore, useSdI18n } from '../../../core/index.js';
import { sdIsEmpty, sdSerializeDataValue } from '../../../utilities/data-state/index.js';
import { inputSizes, safeViewLink } from '../../input/src/input.adapter.js';
import type { SdFormControl } from '../../models/index.js';
import type { SelectionProps } from './select.types.js';

export function editorProps<T, V>(
  props: SelectionProps<T, V, string>,
  field: SdFormControl<V>,
  id: string,
  loading: boolean,
) {
  const error = field.touched && field.errorMessage;
  return {
    id,
    'aria-label': props['aria-label'] || (!props.label ? props.placeholder || field.name : undefined),
    'aria-labelledby': !props['aria-label'] && props.label && !field.isInline ? id + '-label' : undefined,
    'aria-required': field.required,
    'aria-readonly': field.readonly || undefined,
    'aria-describedby': error ? id + '-error' : props.helperText ? id + '-hint' : undefined,
    'aria-invalid': error ? true : undefined,
    'aria-busy': loading || field.pending || undefined,
    'data-loading': String(loading),
    'data-empty': String(sdIsEmpty(field.value)),
    'data-value': sdSerializeDataValue(field.value),
    'data-required': String(field.required),
    'data-disabled': String(field.disabled),
    'data-invalid': String(!!field.visibleErrorMessage),
    'data-error-message': field.errorMessage,
    size: inputSizes[props.size ?? 'md'],
    disabled: field.disabled,
    status: error ? ('error' as const) : undefined,
    variant: field.isInline
      ? ('borderless' as const)
      : (props.appearance ?? props.form?.appearance) === 'fill'
        ? ('filled' as const)
        : ('outlined' as const),
    className: 'sd-input__control',
    style: { width: '100%' },
    virtual: fieldFlag(props.virtualScroll),
    listItemHeight: props.itemSize ?? 36,
    listHeight: (props.itemSize ?? 36) * 7,
    onBlur: field.markAsTouched,
  };
}

export function SelectionField<T, V>({
  props,
  field,
  id,
  source,
  clear,
  children,
  open,
  openPanel,
  query,
  closedError,
  onKeyDownCapture,
  onCompositionStartCapture,
  onCompositionEndCapture,
  prefix,
  extra,
}: {
  props: SelectionProps<T, V, string>;
  field: SdFormControl<V>;
  id: string;
  source: {
    display: string;
    selectedItems: T[];
  };
  clear: () => void;
  children: ReactNode;
  open: boolean;
  openPanel: () => void;
  query: string;
  closedError?: ReactNode;
  onKeyDownCapture?: KeyboardEventHandler<HTMLDivElement>;
  onCompositionStartCapture?: CompositionEventHandler<HTMLDivElement>;
  onCompositionEndCapture?: CompositionEventHandler<HTMLDivElement>;
  prefix?: ReactNode;
  extra?: ReactNode;
}) {
  const { t } = useSdI18n();
  const { label, helperText, model } = props;
  const { isViewed, isInline, required, disabled, readonly } = field;
  const { display, selectedItems } = source;
  const href = safeViewLink(props.hyperlink);
  const error = field.touched && field.errorMessage;
  const hideInlineError = fieldFlag(props.hideInlineError);
  const caption = props.renderLabel ? props.renderLabel(label) : label;
  const showClear =
    !required && !disabled && !readonly && fieldFlag(props.clearable, true) && !sdIsEmpty(model);
  const trigger = useRef<HTMLButtonElement>(null);
  const inline = isInline && !readonly && !disabled;
  useLayoutEffect(() => {
    if (!inline || !open) return;
    const button = trigger.current;
    const input = button?.ownerDocument.getElementById(id);
    if (!button || !input) return;
    input.focus({ preventScroll: true });
    return () => {
      // Leave external clicks and Tab alone. A completed in-place edit returns to its trigger.
      if (input.ownerDocument.activeElement === input) button.focus({ preventScroll: true });
    };
  }, [id, inline, open]);

  function view() {
    if (props.renderView) return props.renderView(model, display, selectedItems);
    if (href) return <a href={href}>{display || '--'}</a>;
    return <span>{display || '--'}</span>;
  }

  if (isViewed || (isInline && readonly))
    return (
      <div className="sd-input sd-input--view">
        {caption && <span className="sd-input__label">{caption}</span>}
        {view()}
        {closedError}
      </div>
    );
  return (
    <div className="sd-input sd-selection" data-inline={isInline} data-size={props.size ?? 'md'}>
      <div className="sd-input__field">
        {props.renderLabel ? (
          <label id={id + '-label'} htmlFor={id} className="sd-input__label">
            {caption}
          </label>
        ) : (
          label && <FieldLabel id={id} label={label} required={required} />
        )}
        <div
          className="sd-selection__row"
          onKeyDownCapture={onKeyDownCapture}
          onCompositionStartCapture={onCompositionStartCapture}
          onCompositionEndCapture={onCompositionEndCapture}
        >
          {prefix}
          {inline ? (
            <div className="sd-selection__inline">
              <div className="sd-selection__face">
                {label && <span className="sd-selection__caption">{label}</span>}
                <div id={id + '-view'} className="sd-selection__view">
                  {view()}
                </div>
                <button
                  type="button"
                  className="sd-selection__edit"
                  ref={trigger}
                  aria-label={
                    t('core.component.form-builder.value-box.edit') +
                    ' ' +
                    (props['aria-label'] || label || props.placeholder || field.name)
                  }
                  aria-haspopup="listbox"
                  aria-expanded={open}
                  aria-describedby={id + '-view' + (error ? ' ' + id + '-error' : '')}
                  onClick={openPanel}
                >
                  <GlyphPencil aria-hidden="true" />
                </button>
              </div>
              {open && query && (
                <span className="sd-selection__query" aria-hidden="true">
                  {query}
                </span>
              )}
              <div className="sd-selection__editor" inert={!open} hidden={!open}>
                {children}
              </div>
            </div>
          ) : (
            children
          )}
          {showClear && (
            <button
              className="sd-input__clear"
              type="button"
              aria-label={t('core.form.select.clear')}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                clear();
                if (inline) trigger.current?.focus({ preventScroll: true });
              }}
            >
              <GlyphX aria-hidden="true" />
            </button>
          )}
          {extra}
          {error && hideInlineError && (
            <Tooltip title={error}>
              <GlyphCircleAlert className="sd-input__error" aria-hidden="true" />
            </Tooltip>
          )}
        </div>
      </div>
      <div className="sd-input__details">
        {error ? (
          <span
            role="alert"
            id={id + '-error'}
            className={hideInlineError ? 'sd-input__hidden' : 'sd-input__error'}
          >
            {error}
          </span>
        ) : (
          helperText && <span id={id + '-hint'}>{helperText}</span>
        )}
      </div>
      {closedError}
    </div>
  );
}

// Ant Design names the combobox but exposes no prop for the associated listbox.
// Limit the lookup to this portal, including when several menus are mounted.
export function SelectionPopup({ label, children }: { label: string; children: ReactNode }) {
  const { theme, i18n } = useSdCore();
  return (
    <div
      role="region"
      aria-label={label}
      className="sd-core sd-selection-popup"
      lang={i18n.locale}
      style={themeStyle(theme)}
      data-sd-theme={theme.mode}
      ref={(root) => {
        const list = root?.querySelector('[role="listbox"]');
        if (list && !list.hasAttribute('aria-labelledby')) list.setAttribute('aria-label', label);
      }}
    >
      {children}
    </div>
  );
}
