import type { Ref } from 'react';
import type { FieldFlag } from '../../models/src/field-flag.js';
import type { SelectionProps, SelectionRef } from '../../select/src/select.types.js';
export interface SdAutocompleteProps<T = unknown> extends SelectionProps<T, string | number, string> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdAutocompleteRef<T>>;
  addable?: FieldFlag;
  onAdd?: () => void;
}
export interface SdAutocompleteRef<T = unknown> extends SelectionRef<string | number> {
  readonly selected: T | undefined;
  readonly filteredItems: T[];
  /** Takes the focus away from the field. */
  blur(): void;
  onSelect(item: T): void;
}
