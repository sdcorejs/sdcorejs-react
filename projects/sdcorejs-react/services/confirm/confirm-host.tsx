import { useEffect, useState, type ComponentType } from 'react';
import { useObserved } from '../use-observed.js';
import type { ConfirmRequest } from './confirm.model.js';
import type { SdConfirmService } from './confirm.service.js';

/** Load the dialog and its fields with the first question. Many users of the provider never ask one. */
export function ConfirmHost({ service }: { service: SdConfirmService }) {
  const requests = useObserved(service.requests);
  const [Dialog, show] = useState<ComponentType<{ request: ConfirmRequest }>>();
  const missing = !Dialog && requests.length > 0;
  useEffect(() => {
    if (!missing) return;
    let active = true;
    import('./confirm-dialog.js').then(
      (module) => {
        if (active) show(() => module.ConfirmDialog);
      },
      (error: unknown) => {
        for (const request of service.requests.value) request.fail(error);
      },
    );
    return () => {
      active = false;
    };
  }, [missing, service]);
  return Dialog && requests.map((request) => <Dialog key={request.id} request={request} />);
}
