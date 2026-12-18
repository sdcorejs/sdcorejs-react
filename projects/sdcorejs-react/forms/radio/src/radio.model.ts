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
  readonly autoId: string | undefined;
  readonly isViewed: boolean;
  /** Required takes priority. Errors are shown after leaving the group or marking it touched. */
  readonly visibleError: 'required' | 'inlineError' | undefined;
  readonly formControl: SdFormControl<SdRadioValue>;
  readonly normalizedItems: readonly T[];
  readonly viewedText: string;
  reValidate(): void;
}

/** Consumer-owned records. Supply the key and text field names even for an empty list. */
export interface SdRadioProps<T extends object = object> extends Pick<
  SdFormControlOptions<SdRadioValue>,
  'model' | 'form' | 'name' | 'viewed' | 'inlineError'
> {
  ref?: Ref<SdRadioRef<T>>;
  required?: FieldFlag;
  disabled?: FieldFlag;
  autoId?: string | null;
  label?: ReactNode;
  suffix?: ReactNode;
  placeholder?: string | null;
  /** Accessible name when there is no visible label. */
  'aria-label'?: string;
  display?: 'row' | 'column' | null;
  items?: readonly T[] | null;
  valueField: string;
  displayField: string;
  color?: Color | null;
  hyperlink?: string | null;
  onModelChange?: (value: SdRadioValue) => void;
  onSdChange?: (value: unknown) => void;
  onSdSelection?: (event: SdRadioSelection<T>) => void;
}
