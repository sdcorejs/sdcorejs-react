// Adapted from SDCoreJS Angular v19 at f10b97102 (components/operator/src/operator-group.component.ts, .html), MIT.
import { useId } from 'react';
import type { Operator } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../core/index.js';
import { resolveOptions } from './operator-adapter.js';

export interface SdOperatorGroupProps {
  model?: Operator;
  /** The choices, in this order. Unknown operators are left out. */
  operators?: readonly Operator[];
  /** Above the choices, and the name of the group. Without it only a screen reader hears a name. */
  label?: string | null;
  /** Locks every choice. */
  disabled?: boolean;
  /** Shows only the current operator. */
  readonly?: boolean;
  /** A stable name for tests: `data-autoid` of the group. Each choice adds its operator, as in `code-EQUAL`. */
  autoId?: string;
  onModelChange?: (value: Operator) => void;
}

/**
 * Every allowed operator as a chip with its icon and its name, for a place with room such as a sheet on a phone. One
 * operator is a chip to read, and without operators there is nothing. `SdOperator` is the small one, with a menu.
 */
export function SdOperatorGroup({
  model,
  operators = [],
  label,
  disabled,
  readonly,
  autoId,
  onModelChange,
}: SdOperatorGroupProps) {
  const { t } = useSdI18n();
  const id = useId();
  const allowed = resolveOptions(operators, t);
  const choices = readonly || allowed.length < 2 ? [] : allowed;
  const single = choices.length ? undefined : model ? resolveOptions([model], t)[0] : allowed[0];
  // Without a value nobody knows which one of several is on.
  if (!choices.length && (!single || (!model && allowed.length > 1))) return null;
  return (
    <div className="sd-operator-group">
      {label && (
        <span className="sd-operator-group__label" id={id}>
          {label}
        </span>
      )}
      {choices.length ? (
        // Real radio buttons cover the chips: arrows change the choice and a screen reader says "2 of 6".
        <div
          className="sd-operator-group__list"
          role="radiogroup"
          aria-labelledby={label ? id : undefined}
          aria-label={label ? undefined : t('core.component.operator.choose')}
          data-autoid={autoId}
        >
          {choices.map((item) => (
            <label key={item.value} className="sd-operator-group__chip">
              <input
                type="radio"
                className="sd-operator-group__radio"
                name={id + '-operator'}
                value={item.value}
                checked={item.value === model}
                disabled={disabled}
                data-autoid={autoId && autoId + '-' + item.value}
                onChange={() => onModelChange?.(item.value)}
              />
              {item.icon}
              <span className="sd-operator-group__text">{item.label}</span>
            </label>
          ))}
        </div>
      ) : (
        <span className="sd-operator-group__chip" data-single="" data-autoid={autoId}>
          {single!.icon}
          <span className="sd-operator-group__text">{single!.label}</span>
        </span>
      )}
    </div>
  );
}
