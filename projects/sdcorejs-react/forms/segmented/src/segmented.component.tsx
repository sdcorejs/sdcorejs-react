import {
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { Button } from 'antd';
import { SdLabel } from '../../label/index.js';
import { useSdI18n } from '../../../core/index.js';
import { glyph } from '../../../components/icon/src/glyph.js';
import { fieldFlag } from '../../models/src/field-flag.js';
import { useSdFormControl } from '../../models/index.js';
import { invalidItems, revealChoice, selectedValues } from './segmented.adapter.js';
import type {
  SdSegmentedItem,
  SdSegmentedModel,
  SdSegmentedProps,
  SdSegmentedValue,
} from './segmented.model.js';
import { ariaName } from '../../../core/aria-name.js';

// Capture the exact primitive key because false is a valid segmented value.
function useSegmentedValidator<T extends SdSegmentedValue>(
  validator: SdSegmentedProps<T>['validator'],
  model: SdSegmentedModel<T>,
) {
  return useMemo(() => {
    if (!validator) return;
    const validators = typeof validator === 'function' ? [validator] : validator;
    if (!validators.length) return;
    return async () => {
      for (const check of validators) {
        const message = await check(model);
        if (message) return message;
      }
      return '';
    };
  }, [validator, model]);
}

/** Roving focus moves independently of selection when multiple choices are allowed. */
export function SdSegmentedComponent<T extends SdSegmentedValue = SdSegmentedValue>({
  ref,
  ...props
}: SdSegmentedProps<T>) {
  const { autoId, label, color = 'primary', size = 'md', type = 'light', validator, renderItem } = props;
  const model = 'model' in props ? props.model : null;
  const { t } = useSdI18n();
  const id = 'sd-segmented-' + useId();
  const loading = fieldFlag(props.loading);
  const items = props.items ?? [];
  const invalid = invalidItems(items);
  const choices = invalid ? [] : items;
  const multiple = !!props.option?.multiple;
  const vertical = props.option?.orientation === 'vertical';
  const validate = useSegmentedValidator<T>(validator, model);
  const field = useSdFormControl<SdSegmentedModel<T>>({
    ...props,
    model,
    name: props.name ?? id,
    disabled: fieldFlag(props.disabled),
    readonly: fieldFlag(props.readonly),
    required: fieldFlag(props.required),
    validator: validate,
    requiredMessage: props.inlineError || t('core.form.segmented.required'),
  });
  useImperativeHandle(ref, () => ({ formControl: field, reValidate: field.reValidate }));
  const error = field.visibleErrorMessage;
  const disabled = field.disabled || loading || invalid;
  const blocked = disabled || field.readonly;
  const values = selectedValues<T>(model, multiple);
  const selected = (item: SdSegmentedItem<T>) => values.some((value) => Object.is(value, item.value));
  const enabled = choices.filter((item) => !item.disabled);
  const [focused, setFocused] = useState<T>();
  const tabItem =
    enabled.find((item) => Object.is(item.value, focused)) ?? enabled.find(selected) ?? enabled[0];
  const pending = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (pending.current) revealChoice(pending.current, vertical);
    pending.current = null;
  });

  function choose(item: SdSegmentedItem<T>) {
    if (blocked || item.disabled) return;
    let next: SdSegmentedModel<T>;
    if (multiple) {
      const toggled = selected(item)
        ? values.filter((value) => !Object.is(value, item.value))
        : [...values, item.value];
      const known = choices
        .map((choice) => choice.value)
        .filter((value) => toggled.some((v) => Object.is(v, value)));
      next = [
        ...known,
        ...toggled.filter((value) => !choices.some((choice) => Object.is(choice.value, value))),
      ];
    } else {
      if (selected(item) && !props.option?.allowEmpty) return;
      next = selected(item) ? null : item.value;
    }
    field.markAsDirty();
    props.onModelChange?.(next);
    props.onSdChange?.(next);
  }

  function navigate(event: KeyboardEvent<HTMLElement>, item: SdSegmentedItem<T>) {
    if (blocked || !enabled.length) return;
    const track = event.currentTarget.parentElement;
    if (!track) return;
    const rtl = getComputedStyle(track).direction === 'rtl';
    const previous = vertical ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft';
    const next = vertical ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight';
    if (![previous, next, 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = enabled.indexOf(item);
    const offset = event.key === previous ? -1 : 1;
    const target =
      event.key === 'Home'
        ? enabled[0]
        : event.key === 'End'
          ? enabled.at(-1)
          : enabled[(index + offset + enabled.length) % enabled.length];
    if (!target) return;
    const button = track.querySelector<HTMLButtonElement>(
      `[data-segmented-index="${choices.indexOf(target)}"]`,
    );
    if (!button) return;
    pending.current = button;
    button.focus({ preventScroll: true });
    if (!multiple && !selected(target)) choose(target);
  }

  const prefix = autoId ? 'forms-segmented-' + autoId : undefined;
  const configError = invalid && !loading;
  return (
    <div className="sd-segmented-host" data-type={type} data-color={color} data-size={size}>
      {label && <SdLabel labelId={id + '-label'} label={label} required={field.required} />}
      <div
        className={`sd-segmented${vertical ? ' sd-segmented--vertical' : ''}${props.option?.stretch ? ' sd-segmented--stretch' : ''}`}
        role={multiple ? 'group' : 'radiogroup'}
        aria-label={ariaName(props) || (label ? undefined : t('core.form.segmented.label'))}
        aria-labelledby={label && !ariaName(props) ? id + '-label' : undefined}
        aria-required={multiple ? undefined : field.required}
        aria-invalid={invalid || !!error}
        aria-busy={loading || field.pending}
        aria-describedby={configError ? id + '-config-error' : error ? id + '-error' : undefined}
        data-autoid={prefix}
        onBlur={(event) => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
            setFocused(undefined);
            field.markAsTouched();
          }
        }}
      >
        {choices.map((item, index) => {
          const checked = selected(item);
          const icon = (name: string) => <span aria-hidden="true">{glyph(name, item.fontSet)}</span>;
          return (
            <Button
              key={typeof item.value + ':' + item.value}
              htmlType="button"
              type="text"
              autoInsertSpace={false}
              className="sd-segmented__item"
              role={multiple ? 'checkbox' : 'radio'}
              aria-label={item.label}
              aria-checked={checked}
              aria-disabled={blocked || !!item.disabled}
              disabled={disabled || item.disabled}
              tabIndex={tabItem === item ? 0 : -1}
              data-segmented-index={String(index)}
              data-autoid={prefix ? prefix + '-item-' + index : undefined}
              onFocus={() => setFocused(item.value)}
              onClick={(event) => {
                // A selected renderItem can grow at the edge of the visible track.
                if (!blocked) pending.current = event.currentTarget;
                choose(item);
              }}
              onKeyDown={(event) => navigate(event, item)}
            >
              {/* Ant Design puts a fragment into one box, and then the space between its parts is gone. */}
              {renderItem?.({ $implicit: item, item, selected: checked })}
              {!renderItem && item.prefixIcon && icon(item.prefixIcon)}
              {!renderItem && !item.iconOnly && <span data-text={item.label}>{item.label}</span>}
              {!renderItem && item.suffixIcon && icon(item.suffixIcon)}
            </Button>
          );
        })}
      </div>
      {loading ? (
        <p className="sd-segmented__state" role="status">
          {t('core.component.data-state.loading.title')}
        </p>
      ) : invalid ? (
        <p id={id + '-config-error'} className="sd-segmented__error" role="alert">
          {t('core.form.segmented.invalid-items')}
        </p>
      ) : (
        !items.length && (
          <p className="sd-segmented__state" role="status">
            {t('core.component.data-state.empty.title')}
          </p>
        )
      )}
      {error && (
        <p id={id + '-error'} className="sd-segmented__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
