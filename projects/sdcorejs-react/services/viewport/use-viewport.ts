import { useCallback, useSyncExternalStore } from 'react';
import { useSdServices } from '../provider.js';
import type { SdViewportSnapshot } from './viewport.model.js';

/** Follow the window size. The server and the first browser render report a desktop. */
export function useSdViewport(): SdViewportSnapshot {
  const { viewport } = useSdServices();
  return useSyncExternalStore(
    useCallback((notify: () => void) => viewport.subscribe(notify), [viewport]),
    () => viewport.value,
    () => viewport.serverValue,
  );
}
