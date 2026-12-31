import { useSyncExternalStore } from 'react';

const phone = '(max-width: 640px)';
function subscribe(change: () => void) {
  const media = window.matchMedia?.(phone);
  media?.addEventListener('change', change);
  return () => media?.removeEventListener('change', change);
}
/** The server and the first client render use the wide layout. */
export function usePhone() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(phone).matches ?? false,
    () => false,
  );
}
