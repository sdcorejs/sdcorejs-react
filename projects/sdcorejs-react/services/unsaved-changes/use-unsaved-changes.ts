import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PageScopeContext } from '../../core/page-scope.js';
import { useSdServices } from '../provider.js';
import { ValueChannel } from '../subscription.js';
import type { SdUnsavedChangesWatcher } from './unsaved-changes.model.js';
import type { SdUnsavedChangesService } from './unsaved-changes.service.js';

export interface SdUnsavedChangesHookOptions extends Omit<SdUnsavedChangesWatcher, 'isDirty' | 'cleanup'> {
  readonly isDirty: boolean;
}

/** Watch the state of a component while it is on the page. Returns the service. */
export function useSdUnsavedChanges(options: SdUnsavedChangesHookOptions): SdUnsavedChangesService {
  const service = useSdServices().unsavedChanges;
  const { id, scope, message, isDirty } = options;
  const page = useContext(PageScopeContext);
  const [source] = useState(() => new ValueChannel(isDirty));
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });
  useEffect(() => source.next(isDirty), [source, isDirty]);
  useEffect(() => {
    const registration = service.registerFor(page, {
      id,
      scope,
      message,
      isDirty: source,
      // Read the callbacks when they run, so they see the current values.
      get save() {
        return latest.current.save;
      },
      get canSave() {
        return latest.current.canSave;
      },
      get reset() {
        return latest.current.reset;
      },
      get discard() {
        return latest.current.discard;
      },
    });
    return () => registration.destroy();
  }, [service, source, page, id, scope, message]);
  return service;
}
