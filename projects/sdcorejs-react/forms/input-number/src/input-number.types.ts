import type { Ref, ReactNode, HTMLAttributes } from 'react';
import type { InputFlags } from '../../input/src/input.model.js';
import type { Operator, Size } from '@sdcorejs/utils/models';
import type {
  ISdFormConfiguration,
  SdFormControl,
  SdFormControlOptions,
  SdLabelPlacement,
} from '../../models/index.js';
export interface SdInputNumberRef {
  readonly id: string;
  readonly autoId: string | undefined;
  readonly isFocused: boolean;
  readonly isViewed: boolean;
  readonly isInline: boolean;
  /** Pattern for the whole formatted number when anchored at the start. */
  readonly regexPattern: string;
  readonly formControl: SdFormControl<number>;
  readonly decimalSeparator: '.' | ',';
  readonly thousandsSeparator: '.' | ',';
  focus(): void;
  blur(): void;
  clear(event?: Pick<Event, 'stopPropagation'>): void;
  reValidate(): void;
  enterInlineEdit(): void;
}
export interface SdInputNumberProps
  extends
    ISdFormConfiguration,
    InputFlags,
    Omit<
      SdFormControlOptions<number>,
      'validationError' | 'empty' | 'requiredMessage' | 'disabled' | 'readonly' | 'required'
    > {
  /** A single condition is implicit. Two or more choices show the condition menu. */
  operators?: readonly Operator[];
  operator?: Operator;
  /** Fires before any model events from an explicit no-data choice. */
  onOperatorChange?: (operator: Operator | undefined) => void;
  ref?: Ref<SdInputNumberRef>;
  id?: string;
  autoId?: string | null;
  'aria-label'?: string;
  label?: string;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  labelPlacement?: SdLabelPlacement;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  floatLabel?: 'auto' | 'always';
  helperText?: string;
  placeholder?: string;
  size?: Size;
  type?: 'positive' | 'negative';
  inputmode?: HTMLAttributes<HTMLInputElement>['inputMode'] | null;
  precision?: number;
  format?: '1,234,567.89' | '1.234.567,89';
  min?: number | string | null;
  max?: number | string | null;
  hyperlink?: string | null;
  suffix?: ReactNode;
  renderLabel?: (label: string | undefined) => ReactNode;
  renderView?: (value: number | null | undefined, display: string) => ReactNode;
  onModelChange?: (value: number | null) => void;
  onSdChange?: (value: number | null) => void;
  onSdFocus?: () => void;
  onSdFocusForceBlur?: () => void;
  onSdBlur?: (value: number | null) => void;
  onKeyupEnter?: (text: string) => void;
  onCleared?: () => void;
}
