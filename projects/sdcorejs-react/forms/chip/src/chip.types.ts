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
  disabled?: FieldFlag;
  required?: FieldFlag;
  appearance?: ISdFormConfiguration['appearance'] | null;
  id?: string;
  autoId?: string | null;
  'aria-label'?: string;
  label?: string | null;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  labelPlacement?: SdLabelPlacement;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  floatLabel?: 'auto' | 'always' | null;
  placeholder?: string | null;
  size?: Size | null;
  removable?: boolean | ((item: V) => boolean) | null;
  hideInlineError?: FieldFlag;
  minCount?: number | null;
  maxCount?: number | null;
  /** @deprecated Use minCount. */
  min?: number | null;
  /** @deprecated Use maxCount. */
  max?: number | null;
  clearable?: FieldFlag;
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
  addable?: FieldFlag;
  addOnBlur?: FieldFlag;
  separators?: readonly string[] | null;
  chipTransform?: ((raw: string) => SdChipValue | null) | null;
  chipValidator?: ((value: SdChipValue) => string | null) | null;
  onModelChange?: (next: SdChipValue[]) => void;
  onSdChange?: (next: SdChipValue[]) => void;
}
export interface SdChipRef {
  readonly inputId: string;
  readonly autoId: string | undefined;
  readonly isViewed: boolean;
  /** Distinct nonempty values shown before folding. */
  readonly chips: readonly SdChipValue[];
  readonly formControl: SdFormControl<readonly SdChipValue[]>;
  focus(): void;
  add(text: string): void;
  remove(item: SdChipValue): void;
  clear(): void;
}
