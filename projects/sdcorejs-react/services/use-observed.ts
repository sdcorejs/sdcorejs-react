import { useCallback, useSyncExternalStore } from 'react';
import type { SdValueObserver } from './subscription.js';

/** Read a service value in a component and render again when it changes. */
export function useObserved<T>(source: SdValueObserver<T>): T {
  const read = () => source.value;
  return useSyncExternalStore(
    useCallback((notify: () => void) => source.subscribe(notify), [source]),
    read,
    read,
  );
}
