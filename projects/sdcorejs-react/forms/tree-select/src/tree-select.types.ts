import type { Ref, ReactNode } from 'react';
import type { NestedKeyOf, Size } from '@sdcorejs/utils/models';
import type { FieldFlag } from '../../models/src/field-flag.js';
import type { SdFormControl, SdFormControlOptions, ISdFormConfiguration } from '../../models/index.js';
import type {
  SdTreeItemContext,
  SdTreeDataSource,
  SdTreeItem,
  SdTreeLoadErrorEvent,
  SdTreeOption,
} from '../../../components/tree/index.js';

export type SdTreeSelectModel<TKey> = TKey | TKey[] | null | undefined;
export type SdTreeSelectTemplateContext<T> = SdTreeItemContext<T>;
export interface SdTreeSelectRef<T = unknown, TKey = string | number> {
  readonly formControl: SdFormControl<SdTreeSelectModel<TKey>>;
  focus(): void;
  open(): void;
  cancel(): void;
  applySelection(): void;
  clear(): void;
  filter(text: string): void;
  retry(): void;
  keyOf(item: T): TKey;
  displayEntity(item: T): string;
}
export interface SdTreeSelectProps<T = unknown, TKey = string | number>
  extends
    ISdFormConfiguration,
    Omit<
      SdFormControlOptions<SdTreeSelectModel<TKey>>,
      'validationError' | 'requiredMessage' | 'empty' | 'disabled' | 'readonly' | 'required'
    > {
  ref?: Ref<SdTreeSelectRef<T, TKey>>;
  id?: string;
  autoId?: string | null;
  label?: string;
  helperText?: string;
  placeholder?: string | null;
  modalTitle?: string | null;
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string;
  size?: Size;
  disabled?: FieldFlag;
  readonly?: FieldFlag;
  required?: FieldFlag;
  hideInlineError?: FieldFlag;
  items?: SdTreeDataSource<SdTreeItem<T>>;
  tree?: SdTreeOption<T>;
  /** Dot-separated property path for keys when no keySelector is supplied. */
  valueField?: NestedKeyOf<T>;
  keySelector?: (item: T) => TKey;
  displayField?: NestedKeyOf<T>;
  displayWith?: (item: T) => string;
  compareWith?: (left: TKey, right: TKey) => boolean;
  disabledNode?: (item: T, selectedItems: T[]) => boolean;
  multiple?: FieldFlag;
  cascade?: 'independent' | 'descendants';
  clearable?: FieldFlag;
  renderNode?: (context: SdTreeSelectTemplateContext<T>) => ReactNode;
  onModelChange?: (model: SdTreeSelectModel<TKey>) => void;
  onSdChange?: (model: SdTreeSelectModel<TKey>) => void;
  onLoadError?: (event: SdTreeLoadErrorEvent<T>) => void;
}
