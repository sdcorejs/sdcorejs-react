import type { ReactNode, Ref } from 'react';
import type { Color, Size } from '@sdcorejs/utils/models';
import type { FieldFlag } from '../../models/src/field-flag.js';
import type { SdCustomValidator, SdFormControl, SdFormControlOptions } from '../../models/index.js';

/** Numeric keys must be finite. Keys of different types remain distinct. */
export type SdSegmentedValue = string | number | boolean;
/** Selection shape depends on the runtime multiple option. */
export type SdSegmentedModel<T extends SdSegmentedValue = SdSegmentedValue> =
  T | readonly T[] | null | undefined;
export type SdSegmentedType = 'light' | 'fill' | 'outline';

export interface SdSegmentedItem<T extends SdSegmentedValue = SdSegmentedValue> {
  readonly value: T;
  /** Accessible name even in icon-only mode. */
  readonly label: string;
  readonly prefixIcon?: string;
  readonly suffixIcon?: string;
  readonly fontSet?:
    'material-icons' | 'material-icons-outlined' | 'material-icons-round' | 'material-icons-sharp' | 'lucide';
  readonly iconOnly?: boolean;
  readonly disabled?: boolean;
}

export interface SdSegmentedOption {
  /** Multiple mode emits a fresh array in item order. */
  readonly multiple?: boolean;
  /** A repeated single selection clears to null. */
  readonly allowEmpty?: boolean;
  readonly orientation?: 'horizontal' | 'vertical';
  readonly stretch?: boolean;
}

/** Context for noninteractive content rendered inside each choice. */
export interface SdSegmentedItemTemplateContext<T extends SdSegmentedValue = SdSegmentedValue> {
  readonly $implicit: SdSegmentedItem<T>;
  readonly item: SdSegmentedItem<T>;
  readonly selected: boolean;
}

export interface SdSegmentedRef<T extends SdSegmentedValue = SdSegmentedValue> {
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl<SdSegmentedModel<T>>;
  /** Runs the `validator` again. */
  reValidate(): void;
}

/** Controlled choice group. Parent code owns any associated panels. */
export interface SdSegmentedProps<T extends SdSegmentedValue = SdSegmentedValue> extends Pick<
  SdFormControlOptions<SdSegmentedModel<T>>,
  'model' | 'form' | 'name' | 'inlineError'
> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdSegmentedRef<T>>;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** The label of the field. It also names the field for a screen reader. */
  label?: string | null;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string | null;
  /** The height of the field. */
  size?: Size;
  color?: Color;
  type?: SdSegmentedType;
  items?: readonly SdSegmentedItem<T>[] | null;
  option?: SdSegmentedOption | null;
  /** Locks the field and leaves it out of `form.value`. */
  disabled?: FieldFlag;
  /** Shows the value in the field without editing. It stays in `form.value`. */
  readonly?: FieldFlag;
  /** The field needs a value. The message shows after the field was used or the form was submitted. */
  required?: FieldFlag;
  loading?: FieldFlag;
  /** Your own rule. Return a message, or an empty string when the value is good. It can be asynchronous. */
  validator?:
    SdCustomValidator<SdSegmentedModel<T>> | readonly SdCustomValidator<SdSegmentedModel<T>>[] | null;
  renderItem?: (context: SdSegmentedItemTemplateContext<T>) => ReactNode;
  /** Every change by the user. Store the value here and pass it back as `model`. A write by the parent does not call it. */
  onModelChange?: (model: SdSegmentedModel<T>) => void;
  /** After `onModelChange`, for other work such as loading data. Do not store the value here as well. */
  onSdChange?: (model: SdSegmentedModel<T>) => void;
}
