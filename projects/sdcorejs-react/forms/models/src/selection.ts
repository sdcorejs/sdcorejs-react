/** Typed values and matching items for both single and multiple selection events. */
export interface SdSelectionData<T = unknown> {
  multiple?: boolean;
  values: (string | number | boolean | null)[];
  selectedItems: T[];
  value?: string | number | boolean | null;
  selectedItem?: T | null;
}
/** Request a result list or the labels for a committed selection. */
export interface SdSearchReq<TData extends string | number | boolean = string> {
  type: 'SEARCH' | 'VALUE';
  searchText?: string;
  searchFields?: string[];
  value?: TData | TData[];
}
/** Load selection rows. React keys include booleans so false stays selectable. */
export type SdSearch<T = unknown> = (request: SdSearchReq<string | number | boolean>) => Promise<T[]>;
