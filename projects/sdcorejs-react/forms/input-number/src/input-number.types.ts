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
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  readonly autoId: string | undefined;
  readonly isFocused: boolean;
  /** The field shows its value as text now. */
  readonly isViewed: boolean;
  readonly isInline: boolean;
  /** Pattern for the whole formatted number when anchored at the start. */
  readonly regexPattern: string;
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl<number>;
  readonly decimalSeparator: '.' | ',';
  readonly thousandsSeparator: '.' | ',';
  /** Moves the focus to the field. */
  focus(): void;
  /** Takes the focus away from the field. */
  blur(): void;
  /** Empties the field, as its button does. */
  clear(event?: Pick<Event, 'stopPropagation'>): void;
  /** Runs the `validator` again. */
  reValidate(): void;
  /** Opens the editor of a field with `viewed="inline"`. */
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
  /** The chosen condition, such as `EQUAL`. */
  operator?: Operator;
  /** Fires before any model events from an explicit no-data choice. */
  onOperatorChange?: (operator: Operator | undefined) => void;
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdInputNumberRef>;
  id?: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  /** The label of the field. It also names the field for a screen reader. */
  label?: string;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  labelPlacement?: SdLabelPlacement;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  floatLabel?: 'auto' | 'always';
  /** A hint under the field. An error takes its place. */
  helperText?: string;
  /** Shown while the field is empty. It does not replace the `label`. */
  placeholder?: string;
  /** The height of the field. */
  size?: Size;
  type?: 'positive' | 'negative';
  inputmode?: HTMLAttributes<HTMLInputElement>['inputMode'] | null;
  precision?: number;
  format?: '1,234,567.89' | '1.234.567,89';
  /** The smallest value that is allowed. */
  min?: number | string | null;
  /** The largest value that is allowed. */
  max?: number | string | null;
  /** Makes the text of a viewed value a link. */
  hyperlink?: string | null;
  /** Content after the value. */
  suffix?: ReactNode;
  /** Draws the label. Keep `label` as well, because it names the field. */
  renderLabel?: (label: string | undefined) => ReactNode;
  /** Draws the value when the field is `viewed`. */
  renderView?: (value: number | null | undefined, display: string) => ReactNode;
  /** Every change by the user. Store the value here and pass it back as `model`. A write by the parent does not call it. */
  onModelChange?: (value: number | null) => void;
  /** After `onModelChange`, for other work such as loading data. Do not store the value here as well. */
  onSdChange?: (value: number | null) => void;
  /** The field got the focus. */
  onSdFocus?: () => void;
  onFocusForceBlur?: () => void;
  /** The focus left the field. */
  onSdBlur?: (value: number | null) => void;
  onKeyupEnter?: (text: string) => void;
  onCleared?: () => void;
}
