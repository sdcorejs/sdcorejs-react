import type { FieldFlag } from '../../models/src/field-flag.js';
import type { ReactNode, Ref } from 'react';
import type { Size } from '@sdcorejs/utils/models';
import type {
  ISdFormConfiguration,
  SdFormControl,
  SdFormControlOptions,
  SdLabelPlacement,
} from '../../models/index.js';
export type SdChipValue = string | number;
export interface ChipOptions<V, M> extends Omit<
  SdFormControlOptions<M>,
  'empty' | 'validationError' | 'requiredMessage' | 'required' | 'disabled'
> {
  /** Locks the field and leaves it out of `form.value`. */
  disabled?: FieldFlag;
  /** The field needs a value. The message shows after the field was used or the form was submitted. */
  required?: FieldFlag;
  /** `outline` or `fill`. It wins over the one of the form. */
  appearance?: ISdFormConfiguration['appearance'] | null;
  id?: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  /** The label of the field. It also names the field for a screen reader. */
  label?: string | null;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  labelPlacement?: SdLabelPlacement;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  floatLabel?: 'auto' | 'always' | null;
  /** Shown while the field is empty. It does not replace the `label`. */
  placeholder?: string | null;
  /** The height of the field. */
  size?: Size | null;
  removable?: boolean | ((item: V) => boolean) | null;
  /** Shows an icon instead of the message under the field. */
  hideInlineError?: FieldFlag;
  minCount?: number | null;
  maxCount?: number | null;
  /** @deprecated Use minCount. */
  min?: number | null;
  /** @deprecated Use maxCount. */
  max?: number | null;
  /** Offers a button that empties the field. */
  clearable?: FieldFlag;
  maxVisible?: number | null;
  /** Makes the text of a viewed value a link. */
  hyperlink?: string | null;
  /** Replaces the static label or the text inside a top label. */
  renderLabel?: (label: string | undefined) => ReactNode;
  /** Static value template. Takes precedence over the preview and hyperlink. */
  renderView?: (items: readonly V[]) => ReactNode;
}
export interface SdChipProps extends ChipOptions<SdChipValue, readonly SdChipValue[]> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdChipRef>;
  /** Noninteractive content for the edit button. Receives all submitted rows, including repeats. */
  renderPreview?: (items: readonly SdChipValue[]) => ReactNode;
  addable?: FieldFlag;
  addOnBlur?: FieldFlag;
  separators?: readonly string[] | null;
  chipTransform?: ((raw: string) => SdChipValue | null) | null;
  chipValidator?: ((value: SdChipValue) => string | null) | null;
  /** Every change by the user. Store the value here and pass it back as `model`. A write by the parent does not call it. */
  onModelChange?: (next: SdChipValue[]) => void;
  /** After `onModelChange`, for other work such as loading data. Do not store the value here as well. */
  onSdChange?: (next: SdChipValue[]) => void;
}
export interface SdChipRef {
  /** The `id` of the input element. */
  readonly inputId: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  readonly autoId: string | undefined;
  /** The field shows its value as text now. */
  readonly isViewed: boolean;
  /** Distinct nonempty values shown before folding. */
  readonly chips: readonly SdChipValue[];
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl<readonly SdChipValue[]>;
  /** Moves the focus to the field. */
  focus(): void;
  add(text: string): void;
  remove(item: SdChipValue): void;
  /** Empties the field, as its button does. */
  clear(): void;
}
