import { useCallback, useSyncExternalStore } from 'react';

/** Follow a media query. False skips it. The server and browsers without matchMedia report false. */
export function useMedia(query: string | false): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const media = query ? window.matchMedia?.(query) : undefined;
      media?.addEventListener('change', notify);
      return () => media?.removeEventListener('change', notify);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => !!query && (window.matchMedia?.(query).matches ?? false),
    () => false,
  );
}
/** Below the tablet breakpoint of the Angular viewport service. */
export const phoneQuery = '(max-width: 767.98px)';
