import type { Ref } from 'react';
import type { Color, Size } from '@sdcorejs/utils/models';
import type { SdFormControl, SdFormControlOptions } from '../../models/index.js';

/** Current registered value and interaction state, updated after each render. */
export interface SdCheckboxRef {
  /** Stable identifier of the native input when the editor is mounted. */
  readonly id: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  readonly autoId: string | undefined;
  /** The field shows its value as text now. */
  readonly isViewed: boolean;
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl;
}

/** Accept any model for compatibility. User activation always produces a boolean. */
export interface SdCheckboxProps extends Pick<
  SdFormControlOptions<unknown>,
  'form' | 'name' | 'model' | 'viewed' | 'inlineError'
> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdCheckboxRef>;
  /** Presence of the empty attribute disables the checkbox. The literal "false" enables it. */
  disabled?: boolean | '' | 'true' | 'false' | null;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** The label of the field. It also names the field for a screen reader. */
  label?: string | null;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  color?: Color | null;
  /** The height of the field. */
  size?: Size;
  /** Every change by the user. Store the value here and pass it back as `model`. A write by the parent does not call it. */
  onModelChange?: (value: boolean) => void;
  /** After `onModelChange`, for other work such as loading data. Do not store the value here as well. */
  onSdChange?: (value: boolean) => void;
}
