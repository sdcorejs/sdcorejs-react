import { Fragment, useImperativeHandle, useRef, type Ref } from 'react';
import { GlyphCheck, GlyphChevronDown } from '../../icon/src/lucide.js';
import type { Operator } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../core/index.js';
import { SdButton, SdButtonItem, SdButtonItemDivider } from '../../button/index.js';
import { resolveOperator, resolveOptions } from './operator-adapter.js';

export type SdOperatorSize = 'xs' | 'sm' | 'md';
export interface SdOperatorRef {
  /** Opens it. */
  open(): void;
  /** Moves the focus to it. */
  focus(): void;
  select(value: Operator): void;
}
export interface SdOperatorProps {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdOperatorRef>;
  model?: Operator;
  operators?: readonly Operator[];
  /** Locks it. */
  disabled?: boolean;
  readonly?: boolean;
  active?: boolean;
  size?: SdOperatorSize | null;
  showCode?: boolean;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string;
  onModelChange?: (value: Operator | undefined) => void;
  /** Runs on explicit menu choices including a repeated selection. */
  onChosen?: (value: Operator) => void;
}

/** A localized, controlled filter condition. The application owns the model. */
export function SdOperator({
  ref,
  model,
  operators = [],
  size,
  disabled,
  readonly,
  active,
  showCode,
  autoId,
  onModelChange,
  onChosen,
}: SdOperatorProps) {
  const { t } = useSdI18n();
  const current = resolveOperator(model, t, size ?? 'md');
  const name = current.label
    ? t('core.component.operator.current', { operator: current.label })
    : t('core.component.operator.choose');
  const items = resolveOptions(operators, t);
  const host = useRef<HTMLSpanElement>(null);
  const trigger = () => host.current?.querySelector('button');
  function select(value: Operator) {
    if (disabled || readonly) return;
    if (model !== value) onModelChange?.(value);
    onChosen?.(value);
  }
  useImperativeHandle(ref, () => ({
    open() {
      const el = trigger();
      if (el && el.getAttribute('aria-expanded') === 'false') el.click();
    },
    focus() {
      trigger()?.focus();
    },
    select,
  }));
  if (readonly && !disabled)
    return (
      <span
        role="img"
        className="sd-operator"
        title={current.label || name}
        aria-label={current.label || name}
        data-autoid={autoId}
      >
        {current.icon}
      </span>
    );
  return (
    <span className="sd-operator" ref={host} data-size={size ?? 'md'} data-autoid={autoId}>
      <SdButton
        tooltip={name}
        size="sm"
        type="light"
        disabled={disabled || !items.length}
        color={active ? 'primary' : 'secondary'}
        prefixIcon={size === 'xs' || !current.label ? current.icon : undefined}
        suffixIcon={size === 'xs' ? undefined : <GlyphChevronDown />}
      >
        {size !== 'xs' && current.label}
        {items.map(({ value, label, icon, separated }, index) => (
          <Fragment key={value + '-' + index}>
            {separated && <SdButtonItemDivider />}
            <SdButtonItem
              prefixIcon={icon}
              suffixIcon={value === model ? <GlyphCheck /> : undefined}
              onClick={() => select(value)}
            >
              <span className="sd-operator__option" aria-current={value === model ? 'true' : undefined}>
                {label}
                {showCode && <code>{value}</code>}
              </span>
            </SdButtonItem>
          </Fragment>
        ))}
      </SdButton>
    </span>
  );
}
