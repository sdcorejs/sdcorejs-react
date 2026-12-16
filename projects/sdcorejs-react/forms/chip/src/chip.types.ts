import type { ReactNode, Ref } from 'react';
import type { Size } from '@sdcorejs/utils/models';
import type {
  ISdFormConfiguration,
  SdFormControl,
  SdFormControlOptions,
  SdLabelPlacement,
} from '../../models/index.js';
export type SdChipValue = string | number;
export interface ChipOptions<V, M>
  extends
    ISdFormConfiguration,
    Omit<SdFormControlOptions<M>, 'empty' | 'validationError' | 'requiredMessage'> {
  id?: string;
  autoId?: string | null;
  'aria-label'?: string;
  label?: string;
  labelPlacement?: SdLabelPlacement;
  floatLabel?: 'auto' | 'always';
  placeholder?: string;
  size?: Size;
  removable?: boolean | ((item: V) => boolean);
  hideInlineError?: boolean;
  minCount?: number;
  maxCount?: number;
  /** Legacy fallback for minCount. */
  min?: number;
  /** Legacy fallback for maxCount. */
  max?: number;
  clearable?: boolean;
  maxVisible?: number | null;
  hyperlink?: string | null;
  /** Replaces the static label or the text inside a top label. */
  renderLabel?: (label: string | undefined) => ReactNode;
  /** Static value template. Takes precedence over the preview and hyperlink. */
  renderView?: (items: readonly V[]) => ReactNode;
}
export interface SdChipProps extends ChipOptions<SdChipValue, readonly SdChipValue[]> {
  ref?: Ref<SdChipRef>;
  /** Noninteractive content for the edit button. Receives all submitted rows, including repeats. */
  renderPreview?: (items: readonly SdChipValue[]) => ReactNode;
  addable?: boolean;
  addOnBlur?: boolean;
  separators?: readonly string[] | null;
  chipTransform?: ((raw: string) => SdChipValue | null) | null;
  chipValidator?: ((value: SdChipValue) => string | null) | null;
  onModelChange?: (next: SdChipValue[]) => void;
  onSdChange?: (next: SdChipValue[]) => void;
}
export interface SdChipRef {
  readonly formControl: SdFormControl<readonly SdChipValue[]>;
  focus(): void;
  add(text: string): void;
  remove(item: SdChipValue): void;
  clear(): void;
}
