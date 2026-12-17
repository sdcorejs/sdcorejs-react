import type { Ref } from 'react';
import type { FieldFlag } from '../../models/src/field-flag.js';
import type { SelectionProps, SelectionRef } from '../../select/src/select.types.js';
export interface SdAutocompleteProps<T = unknown> extends SelectionProps<T, string | number, string> {
  ref?: Ref<SdAutocompleteRef<T>>;
  addable?: FieldFlag;
  onSdAdd?: () => void;
}
export interface SdAutocompleteRef<T = unknown> extends SelectionRef<string | number> {
  readonly selected: T | undefined;
  readonly filteredItems: T[];
  blur(): void;
  onSelect(item: T): void;
}
