import { FieldLabel } from '../../label/src/label.component.js';
import type { KeyboardEventHandler, ReactNode } from 'react';
import { Tooltip } from 'antd';
import { CloseOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import { useSdI18n } from '../../../core/index.js';
import { sdIsEmpty, sdSerializeDataValue } from '../../../utilities/data-state/index.js';
import { inputSizes, safeViewLink } from '../../input/src/input.adapter.js';
import type { SdFormControl } from '../../models/index.js';
import type { SelectionProps, SdSearchReadState } from './select.types.js';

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
    'aria-labelledby':
      !props['aria-label'] && props.label && !field.isInline && props.labelPlacement === 'top'
        ? id + '-label'
        : undefined,
    'aria-required': field.required,
    'aria-readonly': field.readonly || undefined,
    'aria-describedby': error ? id + '-error' : props.helperText ? id + '-hint' : undefined,
    'aria-invalid': error ? true : undefined,
    'aria-busy': loading || field.pending || undefined,
    'data-loading': String(loading),
    'data-empty': String(sdIsEmpty(props.model)),
    'data-value': sdSerializeDataValue(props.model),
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
    virtual: !!props.virtualScroll,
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
  raised,
  onKeyDownCapture,
  prefix,
  extra,
}: {
  props: SelectionProps<T, V, string>;
  field: SdFormControl<V>;
  id: string;
  source: {
    display: string;
    selectedItems: T[];
    readState: SdSearchReadState;
    retryRead: () => Promise<void>;
    loading: boolean;
  };
  clear: () => void;
  children: ReactNode;
  raised?: boolean;
  onKeyDownCapture?: KeyboardEventHandler<HTMLDivElement>;
  prefix?: ReactNode;
  extra?: ReactNode;
}) {
  const { t } = useSdI18n();
  const { label, helperText, model } = props;
  const { isViewed, isInline, required, disabled, readonly } = field;
  const { readState, loading, retryRead, display, selectedItems } = source;
  const href = safeViewLink(props.hyperlink);
  const error = field.touched && field.errorMessage;
  const showClear = !required && !disabled && !readonly && (props.clearable ?? true) && !sdIsEmpty(model);
  const retry =
    !loading &&
    !props.hideReadError &&
    readState.status === 'error' &&
    (props.renderDataState ? (
      props.renderDataState(readState, retryRead)
    ) : (
      <div role="alert" className="sd-input__error">
        {t('core.component.data-state.error.title')}{' '}
        <button type="button" disabled={disabled} onClick={retryRead}>
          {t('core.common.retry')}
        </button>
      </div>
    ));
  if (isViewed)
    return (
      <div className="sd-input sd-input--view">
        {label && <span className="sd-input__label">{label}</span>}
        {props.renderView ? (
          props.renderView(model, display, selectedItems)
        ) : href ? (
          <a href={href}>{display || '--'}</a>
        ) : (
          <span>{display || '--'}</span>
        )}
        {retry}
      </div>
    );
  return (
    <div className="sd-input sd-selection" data-inline={isInline} data-size={props.size ?? 'md'}>
      <div
        className="sd-input__field"
        data-floating={!!label && !isInline && props.labelPlacement !== 'top'}
        data-raised={!!display || !!raised || !!props.placeholder || props.floatLabel === 'always'}
      >
        {label && (
          <FieldLabel
            id={id}
            label={label}
            required={required}
            top={!isInline && props.labelPlacement === 'top'}
          />
        )}
        <div className="sd-selection__row" onKeyDownCapture={onKeyDownCapture}>
          {prefix}
          {children}
          {showClear && (
            <button
              className="sd-input__clear"
              type="button"
              aria-label={t('core.form.select.clear')}
              onMouseDown={(e) => e.preventDefault()}
              onClick={clear}
            >
              <CloseOutlined aria-hidden="true" />
            </button>
          )}
          {extra}
          {error && props.hideInlineError && (
            <Tooltip title={error}>
              <ExclamationCircleOutlined className="sd-input__error" aria-hidden="true" />
            </Tooltip>
          )}
        </div>
      </div>
      <div className="sd-input__details">
        {error ? (
          <span
            role="alert"
            id={id + '-error'}
            className={props.hideInlineError ? 'sd-input__hidden' : 'sd-input__error'}
          >
            {error}
          </span>
        ) : (
          helperText && <span id={id + '-hint'}>{helperText}</span>
        )}
      </div>
      {retry}
    </div>
  );
}

// Ant Design names the combobox but exposes no prop for the associated listbox.
// Limit the lookup to this portal, including when several menus are mounted.
export function SelectionPopup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="region"
      aria-label={label}
      ref={(root) => {
        const list = root?.querySelector('[role="listbox"]');
        if (list && !list.hasAttribute('aria-labelledby')) list.setAttribute('aria-label', label);
      }}
    >
      {children}
    </div>
  );
}
