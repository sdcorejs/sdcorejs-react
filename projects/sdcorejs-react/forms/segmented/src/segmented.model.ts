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
  readonly formControl: SdFormControl<SdSegmentedModel<T>>;
  reValidate(): void;
}

/** Controlled choice group. Parent code owns any associated panels. */
export interface SdSegmentedProps<T extends SdSegmentedValue = SdSegmentedValue> extends Pick<
  SdFormControlOptions<SdSegmentedModel<T>>,
  'model' | 'form' | 'name' | 'inlineError'
> {
  ref?: Ref<SdSegmentedRef<T>>;
  autoId?: string | null;
  label?: string | null;
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string | null;
  size?: Size;
  color?: Color;
  type?: SdSegmentedType;
  items?: readonly SdSegmentedItem<T>[] | null;
  option?: SdSegmentedOption | null;
  disabled?: FieldFlag;
  readonly?: FieldFlag;
  required?: FieldFlag;
  loading?: FieldFlag;
  validator?:
    SdCustomValidator<SdSegmentedModel<T>> | readonly SdCustomValidator<SdSegmentedModel<T>>[] | null;
  renderItem?: (context: SdSegmentedItemTemplateContext<T>) => ReactNode;
  onModelChange?: (model: SdSegmentedModel<T>) => void;
  onSdChange?: (model: SdSegmentedModel<T>) => void;
}
