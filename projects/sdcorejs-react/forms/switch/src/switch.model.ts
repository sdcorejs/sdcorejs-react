import type { Ref } from 'react';
import type { Color, Size } from '@sdcorejs/utils/models';
import type { FieldFlag } from '../../models/src/field-flag.js';
import type { SdFormControl, SdFormControlOptions } from '../../models/index.js';

/** Validation and interaction snapshots, including the effect of hideInlineError. */
export interface SdSwitchRef {
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl<boolean>;
  readonly connectorState: SdFormControl<boolean>;
  readonly errorMessage: string | undefined;
  readonly visibleErrorMessage: string | undefined;
}

/** Boolean switch. An omitted model defaults to false. Nullish values fail required. */
export interface SdSwitchProps extends Pick<
  SdFormControlOptions<boolean>,
  'form' | 'name' | 'model' | 'viewed'
> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdSwitchRef>;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** The label of the field. It also names the field for a screen reader. */
  label?: string | null;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  color?: Color | null;
  /** The height of the field. */
  size?: Size;
  /** Locks the field and leaves it out of `form.value`. */
  disabled?: FieldFlag;
  /** The field needs a value. The message shows after the field was used or the form was submitted. */
  required?: FieldFlag;
  /** Shows an icon instead of the message under the field. */
  hideInlineError?: FieldFlag;
  /** Every change by the user. Store the value here and pass it back as `model`. A write by the parent does not call it. */
  onModelChange?: (value: boolean | null | undefined) => void;
  /** After `onModelChange`, for other work such as loading data. Do not store the value here as well. */
  onSdChange?: (value: unknown) => void;
}
