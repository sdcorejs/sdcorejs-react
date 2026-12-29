import type { ReactNode, Ref } from 'react';
import type { Color } from '@sdcorejs/utils/models';
import type { FieldFlag } from '../../models/src/field-flag.js';
import type { SdFormControl, SdFormControlOptions } from '../../models/index.js';

/** Exact primitive option key or an unselected model. */
export type SdRadioValue = string | number | boolean | null | undefined;

/** The first item with a matching string representation, as in Core Angular. */
export interface SdRadioSelection<T extends object = object> {
  value: SdRadioValue;
  item?: T;
}

/** Current field state and a silent validation refresh. */
export interface SdRadioRef<T extends object = object> {
  readonly id: string;
  readonly labelId: string;
  readonly errorId: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  readonly autoId: string | undefined;
  /** The field shows its value as text now. */
  readonly isViewed: boolean;
  /** Required takes priority. Errors are shown after leaving the group or marking it touched. */
  readonly visibleError: 'required' | 'inlineError' | undefined;
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl<SdRadioValue>;
  readonly normalizedItems: readonly T[];
  readonly viewedText: string;
  /** Runs the `validator` again. */
  reValidate(): void;
}

/** Consumer-owned records. Supply the key and text field names even for an empty list. */
export interface SdRadioProps<T extends object = object> extends Pick<
  SdFormControlOptions<SdRadioValue>,
  'model' | 'form' | 'name' | 'viewed' | 'inlineError'
> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdRadioRef<T>>;
  /** The field needs a value. The message shows after the field was used or the form was submitted. */
  required?: FieldFlag;
  /** Locks the field and leaves it out of `form.value`. */
  disabled?: FieldFlag;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** The label of the field. It also names the field for a screen reader. */
  label?: ReactNode;
  /** Content after the value. */
  suffix?: ReactNode;
  /** Shown while the field is empty. It does not replace the `label`. */
  placeholder?: string | null;
  /** Accessible name when there is no visible label. */
  'aria-label'?: string;
  display?: 'row' | 'column' | null;
  items?: readonly T[] | null;
  /** The field of an item that is the value. */
  valueField: string;
  /** The field of an item that is shown. */
  displayField: string;
  color?: Color | null;
  /** Makes the text of a viewed value a link. */
  hyperlink?: string | null;
  /** Every change by the user. Store the value here and pass it back as `model`. A write by the parent does not call it. */
  onModelChange?: (value: SdRadioValue) => void;
  /** After `onModelChange`, for other work such as loading data. Do not store the value here as well. */
  onSdChange?: (value: SdRadioValue) => void;
  onSelection?: (event: SdRadioSelection<T>) => void;
}
