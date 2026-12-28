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
  readonly formControl: SdFormControl<SdEntityPickerModel<TKey>>;
  focus(): void;
  open(): void;
  /** Closes the dialog and keeps the value. */
  cancel(): void;
  /** What the Apply button does. */
  applySelection(): void;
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
  ref?: Ref<SdEntityPickerRef<T, TKey>>;
  id?: string;
  autoId?: string | null;
  label?: string;
  helperText?: string;
  placeholder?: string | null;
  /** Title of the dialog. */
  modalTitle?: string | null;
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string;
  size?: Size;
  disabled?: FieldFlag;
  readonly?: FieldFlag;
  required?: FieldFlag;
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
  multiple?: FieldFlag;
  /** @defaultValue true */
  clearable?: FieldFlag;
  /** The value in the field. It sits inside a button: no links or controls. */
  renderSelected?: (context: SdEntityPickerSelectedTemplateContext<T, TKey>) => ReactNode;
  /** The first cell of a row. */
  renderRow?: (item: T) => ReactNode;
  /** Below the table, for the entities that are picked in the dialog right now. */
  renderDetail?: (context: SdEntityPickerSelectedTemplateContext<T, TKey>) => ReactNode;
  onModelChange?: (model: SdEntityPickerModel<TKey>) => void;
  onSdChange?: (model: SdEntityPickerModel<TKey>) => void;
  /** Shows an Add button in the dialog. Call `retry()` once the new entity is there. */
  onAdd?: () => void;
  /** A page or the names could not be read. */
  onLoadError?: (error: unknown) => void;
}
