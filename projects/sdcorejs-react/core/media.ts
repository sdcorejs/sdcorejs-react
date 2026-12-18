import { useCallback, useSyncExternalStore } from 'react';

/** Follow a media query. The server and browsers without matchMedia report false. */
export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const media = window.matchMedia?.(query);
      media?.addEventListener('change', notify);
      return () => media?.removeEventListener('change', notify);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(query).matches ?? false,
    () => false,
  );
}
/** Below the tablet breakpoint of the Angular viewport service. */
export const phoneQuery = '(max-width: 767.98px)';
