import { useCallback, useSyncExternalStore } from 'react';
import { useOptionalSdServices } from '../provider.js';
import type { SdTaskSnapshot, SdTaskView } from './task.model.js';

const nothing = () => {};

/** Follow a task of the nearest SdServicesProvider. Undefined until an owner watches the id. */
export function useSdTask<TResult = unknown>(
  id: string | null | undefined,
): (SdTaskSnapshot<TResult> & Pick<SdTaskView<TResult>, 'cancel' | 'retry'>) | undefined {
  const service = useOptionalSdServices()?.task;
  const find = () => (id ? service?.get<TResult>(id) : undefined);
  const view = useSyncExternalStore(
    useCallback((notify: () => void) => service?.tasks.subscribe(notify) ?? nothing, [service]),
    find,
    find,
  );
  const read = () => view?.value;
  const snapshot = useSyncExternalStore(
    useCallback((notify: () => void) => view?.subscribe(notify) ?? nothing, [view]),
    read,
    read,
  );
  return view && snapshot && { ...snapshot, cancel: view.cancel, retry: view.retry };
}
