// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/auth guards), MIT.
import { useEffect, useState, type ReactNode } from 'react';
import { useSdAuth } from './auth.provider.js';

export interface SdAuthGuardProps {
  /** Address to ask about. A new address asks again, and the last answer stays until then. */
  url?: string;
  /** Shown when the answer is no, for example a redirect to the sign-in page. */
  fallback?: ReactNode;
  /** Shown while the first answer is awaited. */
  loading?: ReactNode;
  children?: ReactNode;
}

const here = () => (typeof window === 'undefined' ? '' : window.location.pathname + window.location.search);

function Guard({ guard, url, fallback, loading, children }: SdAuthGuardProps & { guard: 'auth' | 'portal' }) {
  const { service } = useSdAuth();
  const [allowed, answer] = useState<boolean>();
  useEffect(() => {
    let current = true;
    service.canActivate(guard, url ?? here()).then(
      (result) => current && answer(result),
      (error: unknown) => {
        if (!current) return;
        console.error('[SdAuthGuard] The check failed', error);
        answer(false);
      },
    );
    return () => {
      current = false;
    };
  }, [service, guard, url]);
  return allowed === undefined ? loading : allowed ? children : fallback;
}

/** Show the page only to signed-in users: it asks `guard.auth` of the configuration. */
export function SdAuthGuard(props: SdAuthGuardProps) {
  return <Guard {...props} guard="auth" />;
}

/** Show the portal only to users who may enter it: it asks `guard.portal` of the configuration. */
export function SdPortalGuard(props: SdAuthGuardProps) {
  return <Guard {...props} guard="portal" />;
}
