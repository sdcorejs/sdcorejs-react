import type { Ref } from 'react';
import type { Color, Size } from '@sdcorejs/utils/models';
import type { SdFormControl, SdFormControlOptions } from '../../models/index.js';

/** Current registered value and interaction state, updated after each render. */
export interface SdCheckboxRef {
  /** Stable identifier of the native input when the editor is mounted. */
  readonly id: string;
  readonly autoId: string | undefined;
  readonly isViewed: boolean;
  readonly formControl: SdFormControl;
}

/** Accept any model for compatibility. User activation always produces a boolean. */
export interface SdCheckboxProps extends Pick<
  SdFormControlOptions<unknown>,
  'form' | 'name' | 'model' | 'viewed' | 'inlineError'
> {
  ref?: Ref<SdCheckboxRef>;
  /** Presence of the empty attribute disables the checkbox. The literal "false" enables it. */
  disabled?: boolean | '' | 'true' | 'false' | null;
  autoId?: string | null;
  label?: string | null;
  'aria-label'?: string;
  color?: Color | null;
  size?: Size;
  onModelChange?: (value: unknown) => void;
  onSdChange?: (value: unknown) => void;
}
