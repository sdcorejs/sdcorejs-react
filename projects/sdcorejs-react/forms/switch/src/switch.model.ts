import type { Ref } from 'react';
import type { Color, Size } from '@sdcorejs/utils/models';
import type { FieldFlag } from '../../models/src/field-flag.js';
import type { SdFormControl, SdFormControlOptions } from '../../models/index.js';

/** Validation and interaction snapshots, including the effect of hideInlineError. */
export interface SdSwitchRef {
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
  ref?: Ref<SdSwitchRef>;
  autoId?: string | null;
  label?: string | null;
  'aria-label'?: string;
  color?: Color | null;
  size?: Size;
  disabled?: FieldFlag;
  required?: FieldFlag;
  hideInlineError?: FieldFlag;
  onModelChange?: (value: boolean | null | undefined) => void;
  onSdChange?: (value: unknown) => void;
}
