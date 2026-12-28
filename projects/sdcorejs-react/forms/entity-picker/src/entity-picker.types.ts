// Adapted from SDCoreJS Angular v19 at 085d4788d (forms/entity-picker), MIT.
import type { ReactNode, Ref } from 'react';
import type { NestedKeyOf, Size } from '@sdcorejs/utils/models';
import type { FieldFlag } from '../../models/src/field-flag.js';
import type { ISdFormConfiguration, SdFormControl, SdFormControlOptions } from '../../models/index.js';
import type { SdQuery, SdQueryField } from '../../../components/query-bar/index.js';
import type { SdTableColumn } from '../../../components/table/index.js';

/** One key, or a list of keys with `multiple`. */
export type SdEntityPickerModel<TKey> = TKey | TKey[] | null | undefined;

export interface SdEntityPickerPage<T> {
  readonly items: readonly T[];
  /** All items that pass the query, not only the ones of this page. */
  readonly total: number;
}
export interface SdEntityPickerRequest<T> {
  /** The chips and the keyword (`search`) of the dialog. */
  readonly query: SdQuery<T>;
  /** Starts at 0. */
  readonly pageIndex: number;
  readonly pageSize: number;
  readonly orderBy?: string;
  readonly orderDirection?: 'ASC' | 'DESC';
  /** Aborted by the next request and when the dialog closes. */
  readonly signal: AbortSignal;
}
export interface SdEntityPickerDataProvider<T, TKey> {
  /** Reads one page for the dialog. */
  load(request: SdEntityPickerRequest<T>): SdEntityPickerPage<T> | Promise<SdEntityPickerPage<T>>;
  /** Finds the entities of keys that no page has brought yet, so the field can show their names. */
  hydrate?(keys: readonly TKey[], signal: AbortSignal): readonly T[] | Promise<readonly T[]>;
}
/** `entities` are the ones that are known so far. `keys` has all of them. */
export interface SdEntityPickerSelectedTemplateContext<T, TKey> {
  readonly entities: readonly T[];
  readonly keys: readonly TKey[];
}

export interface SdEntityPickerRef<T = unknown, TKey = string | number> {
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl<SdEntityPickerModel<TKey>>;
  /** Moves the focus to the field. */
  focus(): void;
  /** Opens the panel. */
  open(): void;
  /** Closes the dialog and keeps the value. */
  cancel(): void;
  /** What the Apply button does. */
  applySelection(): void;
  /** Empties the field, as its button does. */
  clear(): void;
  /** Reads the page again, and the names that could not be found. */
  retry(): void;
  keyOf(item: T): TKey;
  displayEntity(item: T): string;
}

export interface SdEntityPickerProps<T extends object = Record<string, unknown>, TKey = string | number>
  extends
    ISdFormConfiguration,
    Omit<
      SdFormControlOptions<SdEntityPickerModel<TKey>>,
      'validationError' | 'requiredMessage' | 'empty' | 'disabled' | 'readonly' | 'required'
    > {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdEntityPickerRef<T, TKey>>;
  id?: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** The label of the field. It also names the field for a screen reader. */
  label?: string;
  /** A hint under the field. An error takes its place. */
  helperText?: string;
  /** Shown while the field is empty. It does not replace the `label`. */
  placeholder?: string | null;
  /** Title of the dialog. */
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
  /** Where the entities come from. Another provider is used from the next read on. */
  provider?: SdEntityPickerDataProvider<T, TKey> | null;
  /** Columns of the table. Keep the list stable, as for `option` of a table. Without columns the names make one. */
  columns?: readonly SdTableColumn<T>[];
  /** Fields for conditions, besides the keyword. */
  queryFields?: readonly SdQueryField<T>[];
  /** @defaultValue 20 */
  pageSize?: number;
  /** Path of the key in an entity, when there is no `keySelector`. */
  valueField?: NestedKeyOf<T>;
  keySelector?: (item: T) => TKey;
  /** Path of the name in an entity, when there is no `displayWith`. */
  displayField?: NestedKeyOf<T>;
  displayWith?: (item: T) => string;
  /** Tells whether two keys are the same. Defaults to `Object.is`. */
  compareWith?: (left: TKey, right: TKey) => boolean;
  disabledEntity?: (item: T) => boolean;
  /** Several values. The model is a list. */
  multiple?: FieldFlag;
  /** @defaultValue true */
  clearable?: FieldFlag;
  /** The value in the field. It sits inside a button: no links or controls. */
  renderSelected?: (context: SdEntityPickerSelectedTemplateContext<T, TKey>) => ReactNode;
  /** The first cell of a row. */
  renderRow?: (item: T) => ReactNode;
  /** Below the table, for the entities that are picked in the dialog right now. */
  renderDetail?: (context: SdEntityPickerSelectedTemplateContext<T, TKey>) => ReactNode;
  /** Every change by the user. Store the value here and pass it back as `model`. A write by the parent does not call it. */
  onModelChange?: (model: SdEntityPickerModel<TKey>) => void;
  /** After `onModelChange`, for other work such as loading data. Do not store the value here as well. */
  onSdChange?: (model: SdEntityPickerModel<TKey>) => void;
  /** Shows an Add button in the dialog. Call `retry()` once the new entity is there. */
  onAdd?: () => void;
  /** A page or the names could not be read. */
  onLoadError?: (error: unknown) => void;
}
