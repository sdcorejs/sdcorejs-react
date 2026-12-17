import type { NestedKeyOf, Operator, Size } from '@sdcorejs/utils/models';
import type { ReactNode, Ref } from 'react';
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
type Channel = Readonly<
  { operation: 'VALUE' | 'SEARCH' } & (
    { status: 'loading' | 'idle' | 'ready' | 'empty' } | { status: 'error'; error: unknown }
  )
>;
export type SdSearchReadState = Channel & {
  readonly channels: Readonly<{ VALUE: Channel; SEARCH: Channel }>;
};

export interface SelectionProps<T, V, K extends string>
  extends
    ISdFormConfiguration,
    Omit<
      SdFormControlOptions<V>,
      'empty' | 'requiredMessage' | 'validationError' | 'disabled' | 'readonly' | 'required'
    > {
  id?: string;
  'aria-label'?: string;
  autoId?: string | null;
  label?: string;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  labelPlacement?: SdLabelPlacement;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  floatLabel?: 'auto' | 'always';
  helperText?: string;
  placeholder?: string;
  size?: Size;
  valueField?: K;
  displayField?: K;
  disabledField?: K;
  items?: readonly T[] | null | SdSearch<T>;
  cacheChecksum?: unknown;
  limit?: number;
  /** Render a fixed-height window over all matches instead of applying the local limit. */
  virtualScroll?: FieldFlag;
  /** Virtual row height in pixels. Defaults to 36. The viewport contains up to six rows. */
  itemSize?: number;
  hyperlink?: string | null;
  disabled?: FieldFlag;
  readonly?: FieldFlag;
  required?: FieldFlag;
  clearable?: FieldFlag;
  hideInlineError?: FieldFlag;
  hideReadError?: FieldFlag;
  renderItem?: (item: T) => ReactNode;
  /** Replace the visible label. The field keeps label as its accessible name. */
  renderLabel?: (label: string | undefined) => ReactNode;
  renderView?: (model: V | null | undefined, display: string, items: T[]) => ReactNode;
  renderDataState?: (state: SdSearchReadState, retry: () => Promise<void>) => ReactNode;
  onModelChange?: (value: V | null) => void;
  onSdChange?: (value: V | null) => void;
  onSdSelection?: (selection: SdSelectionData<T>) => void;
  onSdReadStateChange?: (state: SdSearchReadState) => void;
}

export interface SelectionRef<V> {
  readonly formControl: SdFormControl<V>;
  readonly readState: SdSearchReadState;
  readonly display: string;
  readonly loading: boolean;
  retryRead(): Promise<void>;
  focus(): void;
  open(): void;
  clear(): void;
  enterInlineEdit(): void;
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
  ref?: Ref<SdSelectRef<T>>;
  multiple?: FieldFlag;
  showSelectAll?: FieldFlag;
  operators?: readonly Operator[];
  operator?: Operator;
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
