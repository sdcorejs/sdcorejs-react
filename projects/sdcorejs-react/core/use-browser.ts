import { useSyncExternalStore } from 'react';

const nothing = () => () => {};
/** False on the server and while the page takes over its HTML. A portal waits for it. */
export function useBrowser(): boolean {
  return useSyncExternalStore(
    nothing,
    () => true,
    () => false,
  );
}
