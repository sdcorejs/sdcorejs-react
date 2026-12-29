// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/routes and core/pattern-shell/shell), MIT.
import { lazy, Suspense, useMemo, useState } from 'react';
import { SdDataState } from '../../../components/data-state/index.js';
import { useNavigation } from '../../../core/navigation.js';
import { SdPermissionGuard } from '../../permission/index.js';
import { PatternShellContext } from './core/pattern-shell/shell/pattern-shell-context.js';
import { SourceDrawer, type SourceDrawerProps } from './core/pattern-shell/source/source-drawer.js';
import { PatternToolbar } from './core/pattern-shell/toolbar/toolbar.js';
import { FailureContext, PatternFailure, type SdPatternFailureRenderer } from './core/routing/failure.js';
import { LeaveGuard } from './core/routing/leave-guard.js';
import { patternSegments } from './core/routing/pattern-address.js';
import { matchRoutes, type PatternRoute } from './core/routing/pattern-route.js';
import { BasePathContext } from './core/routing/pattern-router.js';
import { useTitleFocus } from './core/routing/use-title-focus.js';
import { routes as approval } from './features/approval/routes.js';
import { routes as category } from './features/category/routes.js';
import { routes as customer } from './features/customer/routes.js';
import { routes as dataImport } from './features/import/routes.js';
import { routes as order } from './features/order/routes.js';
import { routes as partner } from './features/partner/routes.js';
import { routes as product } from './features/product/routes.js';
import { routes as settings } from './features/settings/routes.js';

const IndexPage = lazy(() => import('./core/pattern-shell/index/index.page.js'));

const FEATURES: ReadonlyMap<string, readonly PatternRoute[]> = new Map([
  ['product', product],
  ['customer', customer],
  ['order', order],
  ['approval', approval],
  ['category', category],
  ['import', dataImport],
  ['partner', partner],
  ['settings', settings],
]);

const loading = <SdDataState state="loading" fullPage />;

function Screen({ segments }: { segments: readonly string[] | null }) {
  if (segments && !segments.length) return <IndexPage />;
  const [feature = '', ...rest] = segments ?? [];
  const routes = FEATURES.get(feature);
  return (routes && matchRoutes(routes, rest)?.screen) ?? <PatternFailure kind="not-found" />;
}

/** The screen of the current address above the sample toolbar. Screens get the full height here. */
function Shell({ basePath }: { basePath: string }) {
  const { url } = useNavigation();
  const [body, setBody] = useState<HTMLElement | null>(null);
  const [run, setRun] = useState(0);
  const [source, setSource] = useState<SourceDrawerProps['request']>();
  const segments = patternSegments(url, basePath);
  const feature = segments?.[0];
  useTitleFocus(body, segments?.join('/') ?? '');
  const shell = useMemo(
    () => ({
      body,
      openSource: (path?: string) => setSource({ path, feature }),
      reopen: () => setRun((count) => count + 1),
    }),
    [body, feature],
  );
  return (
    <PatternShellContext value={shell}>
      <div className="sd-pattern">
        <div ref={setBody} className="sd-pattern__body">
          <Suspense fallback={loading}>
            {/* Loads the permissions of the sample role before a screen opens. */}
            <SdPermissionGuard loading={loading}>
              <Screen key={`${feature}.${run}`} segments={segments} />
            </SdPermissionGuard>
          </Suspense>
        </div>
        <PatternToolbar />
        <SourceDrawer request={source} onClose={() => setSource(undefined)} />
      </div>
    </PatternShellContext>
  );
}

export interface SdPatternRoutesProps {
  /** The address the screens are below, for example `/pattern`. @defaultValue the root */
  basePath?: string;
  /** Draws the page for a screen that cannot open. By default a message in its place. */
  renderFailure?: SdPatternFailureRenderer;
}

/**
 * The pattern screens of the current address. Render it for every address below `basePath`, inside `SdPatternProvider`,
 * in an element with a height.
 */
export function SdPatternRoutes({ basePath = '', renderFailure }: SdPatternRoutesProps) {
  return (
    <BasePathContext value={basePath}>
      <FailureContext value={renderFailure}>
        <LeaveGuard>
          <Shell basePath={basePath} />
        </LeaveGuard>
      </FailureContext>
    </BasePathContext>
  );
}
