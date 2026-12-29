import { Suspense, useEffect, type ReactNode } from 'react';
import { SdDataState } from '../../../../../components/data-state/index.js';
import { useSdPageList } from '../../../../layout/index.js';
import { SdPermissionGuard } from '../../../../permission/index.js';
import { PatternFailure } from './failure.js';
import { matchPath, type PatternParams } from './pattern-address.js';
import { usePatternRouter } from './pattern-router.js';

export interface PatternRouteContext {
  /** Values of the parts of the path that start with a colon. */
  readonly params: PatternParams;
  /** The open screen below this one, or null. */
  readonly child: ReactNode;
  /** Path of the open screen below this one, as its route writes it. */
  readonly open?: string;
  /** Values of the open screen below this one, for example the `id` of the record beside a list. */
  readonly openParams?: PatternParams;
}

/** One screen of a feature. */
export interface PatternRoute {
  /** Its address below the feature, or below the route around it. A part like `:id` takes any value. */
  readonly path: string;
  /** Needed for this screen and for the ones below it. */
  readonly permission?: string;
  readonly render: (context: PatternRouteContext) => ReactNode;
  /** Screens in the place of this one, or over it. This one stays, with its filters and its scroll position. */
  readonly children?: readonly PatternRoute[];
}

interface Match {
  readonly path: string;
  readonly params: PatternParams;
  readonly screen: ReactNode;
}

/** The code or the permissions of a screen are on their way. Over a list nothing shows until the drawer is there. */
function Loading() {
  return useSdPageList()?.detail === 'drawer' ? null : <SdDataState state="loading" fullPage />;
}

function draw(route: PatternRoute, params: PatternParams, child?: Match): Match {
  const { path, permission, render } = route;
  const screen = render({
    params,
    child: child?.screen ?? null,
    open: child?.path,
    openParams: child?.params,
  });
  // The key: another screen of the same record starts anew and reads it again, for example the detail after a save.
  // Each screen waits for its own code. With one Suspense around all of them the list would go away for its detail.
  return {
    path,
    params,
    screen: (
      <Suspense key={path} fallback={<Loading />}>
        {permission ? (
          <SdPermissionGuard
            permission={permission}
            loading={<Loading />}
            fallback={<PatternFailure kind="forbidden" />}
          >
            {screen}
          </SdPermissionGuard>
        ) : (
          screen
        )}
      </Suspense>
    ),
  };
}

/** Finds the screen of an address. Null when the feature has none. */
export function matchRoutes(routes: readonly PatternRoute[], segments: readonly string[]): Match | null {
  for (const route of routes) {
    const exact = matchPath(route.path, segments);
    if (exact) return draw(route, exact);
    const own = route.path.split('/').filter(Boolean).length;
    const params = route.children && matchPath(route.path, segments.slice(0, own));
    const child = params && matchRoutes(route.children, segments.slice(own));
    if (child) return draw(route, params, child);
  }
  return null;
}

/** Opens another pattern screen in the place of this one. */
export function PatternRedirect({ to }: { to: readonly string[] }) {
  const { href, go } = usePatternRouter();
  const url = href(to);
  useEffect(() => go(url, { replace: true }), [go, url]);
  return <SdDataState state="loading" fullPage />;
}
