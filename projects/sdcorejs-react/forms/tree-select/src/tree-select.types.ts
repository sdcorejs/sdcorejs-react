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
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl<SdTreeSelectModel<TKey>>;
  /** Moves the focus to the field. */
  focus(): void;
  /** Opens the panel. */
  open(): void;
  cancel(): void;
  applySelection(): void;
  /** Empties the field, as its button does. */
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
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdTreeSelectRef<T, TKey>>;
  id?: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** The label of the field. It also names the field for a screen reader. */
  label?: string;
  /** A hint under the field. An error takes its place. */
  helperText?: string;
  /** Shown while the field is empty. It does not replace the `label`. */
  placeholder?: string | null;
  modalTitle?: string | null;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string;
  /** The height of the field. */
  size?: Size;
  /** Locks the field and leaves it out of `form.value`. */
  disabled?: FieldFlag;
  /** Shows the value in the field without editing. It stays in `form.value`. */
  readonly?: FieldFlag;
  /** The field needs a value. The message shows after the field was used or the form was submitted. */
  required?: FieldFlag;
  /** Shows an icon instead of the message under the field. */
  hideInlineError?: FieldFlag;
  items?: SdTreeDataSource<SdTreeItem<T>>;
  tree?: SdTreeOption<T>;
  /** Dot-separated property path for keys when no keySelector is supplied. */
  valueField?: NestedKeyOf<T>;
  keySelector?: (item: T) => TKey;
  /** The field of an item that is shown. */
  displayField?: NestedKeyOf<T>;
  displayWith?: (item: T) => string;
  compareWith?: (left: TKey, right: TKey) => boolean;
  disabledNode?: (item: T, selectedItems: T[]) => boolean;
  /** Several values. The model is a list. */
  multiple?: FieldFlag;
  cascade?: 'independent' | 'descendants';
  /** Offers a button that empties the field. */
  clearable?: FieldFlag;
  renderNode?: (context: SdTreeSelectTemplateContext<T>) => ReactNode;
  /** Every change by the user. Store the value here and pass it back as `model`. A write by the parent does not call it. */
  onModelChange?: (model: SdTreeSelectModel<TKey>) => void;
  /** After `onModelChange`, for other work such as loading data. Do not store the value here as well. */
  onSdChange?: (model: SdTreeSelectModel<TKey>) => void;
  /** The data could not be loaded. */
  onLoadError?: (event: SdTreeLoadErrorEvent<T>) => void;
}
