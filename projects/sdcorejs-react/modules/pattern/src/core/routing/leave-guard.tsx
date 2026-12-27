import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  SdNavigationProvider,
  useNavigation,
  type SdNavigateOptions,
} from '../../../../../core/navigation.js';
import { useSdServices } from '../../../../../services/provider.js';
import { useObserved } from '../../../../../services/use-observed.js';
import { useSdPageFormLeave } from '../../../../layout/index.js';
import { pathOf } from './pattern-address.js';

type Navigate = (url: string, options?: SdNavigateOptions) => void;

function Guard({ url, navigate: go, children }: { url: string; navigate: Navigate; children: ReactNode }) {
  const { createHref } = useNavigation();
  const { unsavedChanges } = useSdServices();
  const leave = useSdPageFormLeave();
  const dirty = useObserved(unsavedChanges.dirty);
  // The address the screens see. It stays behind while the question is open.
  const [shown, setShown] = useState(url);
  const [allowed, setAllowed] = useState(false);
  const elsewhere = url !== shown;
  const blocked = elsewhere && dirty && !allowed && pathOf(url) !== pathOf(shown);
  if (elsewhere && !blocked) {
    setShown(url);
    setAllowed(false);
  }

  const navigate = useCallback<Navigate>(
    async (next, options) => {
      if (pathOf(next) !== pathOf(shown) && unsavedChanges.hasChanges()) {
        if (!(await leave())) return;
        setAllowed(true);
      }
      go(next, options);
    },
    [go, leave, shown, unsavedChanges],
  );

  // Back in the browser, or a link of the application outside these screens.
  useEffect(() => {
    if (!blocked) return;
    let open = true;
    void leave().then((leaves) => {
      if (!open) return;
      if (leaves) setAllowed(true);
      else go(shown, { replace: true });
    });
    return () => {
      open = false;
    };
  }, [blocked, go, leave, shown]);

  return (
    <SdNavigationProvider url={shown} onNavigate={navigate} createHref={createHref}>
      {children}
    </SdNavigationProvider>
  );
}

/**
 * Asks before a screen with unsaved changes gives way to another address, also for Back of the browser. A change of the
 * query keeps the screen, so it asks nothing. Without a router the browser asks when the page closes.
 */
export function LeaveGuard({ children }: { children: ReactNode }) {
  const { url, navigate } = useNavigation();
  return navigate ? (
    <Guard url={url} navigate={navigate}>
      {children}
    </Guard>
  ) : (
    children
  );
}
