export type SdReadOperation = 'TABLE' | 'VALUE' | 'SEARCH';
export type SdReadStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error';

/** Only a current failure exposes the original exception. */
export type SdReadState = Readonly<
  | { status: Exclude<SdReadStatus, 'error'>; operation: SdReadOperation }
  | { status: 'error'; operation: SdReadOperation; error: unknown }
>;

/** The state to show, with the two reads behind it. */
export type SdSearchReadState = SdReadState & {
  readonly channels: Readonly<{ VALUE: SdReadState; SEARCH: SdReadState }>;
};

/** A failed VALUE read comes first, then SEARCH once it has started, then VALUE. */
export function combineReadStates(value: SdReadState, search: SdReadState): SdSearchReadState {
  const current = value.status === 'error' || search.status === 'idle' ? value : search;
  return Object.freeze({ ...current, channels: Object.freeze({ VALUE: value, SEARCH: search }) });
}
