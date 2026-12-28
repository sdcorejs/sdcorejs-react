import type { NestedKeyOf, Operator, Size } from '@sdcorejs/utils/models';
import type { ReactNode, Ref } from 'react';
import type { SdSearchReadState } from '../../../utilities/read-state/index.js';
import type { FieldFlag } from '../../models/src/field-flag.js';
import type {
  ISdFormConfiguration,
  SdFormControl,
  SdFormControlOptions,
  SdLabelPlacement,
  SdSearch,
  SdSelectionData,
} from '../../models/index.js';

export type SdSelectValue = string | number | boolean | (string | number)[] | null;
export type { SdSearch, SdSearchReq, SdSelectionData } from '../../models/index.js';
export type { SdSearchReadState } from '../../../utilities/read-state/index.js';

export interface SelectionProps<T, V, K extends string>
  extends
    ISdFormConfiguration,
    Omit<
      SdFormControlOptions<V>,
      'empty' | 'requiredMessage' | 'validationError' | 'disabled' | 'readonly' | 'required'
    > {
  id?: string;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** The label of the field. It also names the field for a screen reader. */
  label?: string;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  labelPlacement?: SdLabelPlacement;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  floatLabel?: 'auto' | 'always';
  /** A hint under the field. An error takes its place. */
  helperText?: string;
  /** Shown while the field is empty. It does not replace the `label`. */
  placeholder?: string;
  /** The height of the field. */
  size?: Size;
  /** The field of an item that is the value. */
  valueField?: K;
  /** The field of an item that is shown. */
  displayField?: K;
  disabledField?: K;
  items?: readonly T[] | null | SdSearch<T>;
  cacheChecksum?: unknown;
  limit?: number;
  /** Render a fixed-height window over all matches instead of applying the local limit. */
  virtualScroll?: FieldFlag;
  /** Virtual row height in pixels. Defaults to 36. The viewport contains up to six rows. */
  itemSize?: number;
  /** Makes the text of a viewed value a link. */
  hyperlink?: string | null;
  /** Locks the field and leaves it out of `form.value`. */
  disabled?: FieldFlag;
  /** Shows the value in the field without editing. It stays in `form.value`. */
  readonly?: FieldFlag;
  /** The field needs a value. The message shows after the field was used or the form was submitted. */
  required?: FieldFlag;
  /** Offers a button that empties the field. */
  clearable?: FieldFlag;
  /** Shows an icon instead of the message under the field. */
  hideInlineError?: FieldFlag;
  hideReadError?: FieldFlag;
  renderItem?: (item: T) => ReactNode;
  /** Replace the visible label. The field keeps label as its accessible name. */
  renderLabel?: (label: string | undefined) => ReactNode;
  /** Draws the value when the field is `viewed`. */
  renderView?: (model: V | null | undefined, display: string, items: T[]) => ReactNode;
  renderDataState?: (state: SdSearchReadState, retry: () => Promise<void>) => ReactNode;
  /** Every change by the user. Store the value here and pass it back as `model`. A write by the parent does not call it. */
  onModelChange?: (value: V | null) => void;
  /** After `onModelChange`, for other work such as loading data. Do not store the value here as well. */
  onSdChange?: (value: V | null) => void;
  onSelection?: (selection: SdSelectionData<T>) => void;
  onReadStateChange?: (state: SdSearchReadState) => void;
}

export interface SelectionRef<V> {
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl<V>;
  readonly readState: SdSearchReadState;
  readonly display: string;
  readonly loading: boolean;
  retryRead(): Promise<void>;
  /** Moves the focus to the field. */
  focus(): void;
  /** Opens the panel. */
  open(): void;
  /** Empties the field, as its button does. */
  clear(): void;
  /** Opens the editor of a field with `viewed="inline"`. */
  enterInlineEdit(): void;
  /** Runs the `validator` again. */
  reValidate(): void;
}

export interface SdSelectFooterActionContext<T = unknown> {
  searchText: string;
  filteredItems: T[];
  selectedItems: T[];
}
export type SdSelectFooterActionWhenFn<T = unknown> = (
  context: SdSelectFooterActionContext<T>,
) => boolean | Promise<boolean>;
export type SdSelectFooterActionWhen<T = unknown> =
  'always' | 'empty' | 'has-result' | SdSelectFooterActionWhenFn<T>;

export interface SdSelectProps<
  T extends object | string | number = Record<string, unknown>,
> extends SelectionProps<T, SdSelectValue, NestedKeyOf<T> | ''> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdSelectRef<T>>;
  /** Several values. The model is a list. */
  multiple?: FieldFlag;
  showSelectAll?: FieldFlag;
  /** The conditions to choose from. With two or more, a menu stands before the value. */
  operators?: readonly Operator[];
  /** The chosen condition, such as `EQUAL`. */
  operator?: Operator;
  /** The user chose another condition. */
  onOperatorChange?: (operator: Operator | undefined) => void;
  minWidthPanel?: string | number | null;
  renderFooter?: (context: SdSelectFooterActionContext<T>) => ReactNode;
  renderSelected?: (items: T[], display: string) => ReactNode;
}

export interface SdSelectRef<
  T extends object | string | number = Record<string, unknown>,
> extends SelectionRef<SdSelectValue> {
  readonly selectedItems: T[];
  readonly filteredItems: T[];
  readonly searchText: string;
  clearSearch(): void;
  toggleSelectAll(): void;
  itemValue(item: T): unknown;
  itemDisplay(item: T): string;
  itemDisabled(item: T): boolean;
}
