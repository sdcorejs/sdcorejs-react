// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/routes), MIT.
import { lazy, Suspense, useMemo, type ReactNode } from 'react';
import { SdDataState } from '../../../../components/data-state/index.js';
import { useNavigation } from '../../../../core/navigation.js';
import { GenericListPage } from '../pages/generic-list.page.js';
import { useGenericRuntime } from '../registry/generic.provider.js';
import { useGenericAccess } from '../services/index.js';
import { sdGenericRoute, type SdGenericRoute } from './generic-route.js';
import { useGenericGo } from './use-generic-go.js';

// Only administrators open it, and it brings the form builder.
const GenericConfigurationPage = lazy(() => import('../pages/generic-configuration.page.js'));

export interface SdGenericRoutesProps {
  /** The address the screens are below: `/tms` for `/tms/generic/:module/:entity`. @defaultValue the root */
  basePath?: string;
  /** Shown while the permissions of the user load. */
  loading?: ReactNode;
  /** Shown in place of a screen that the user may not open, or that the entity hides. */
  forbidden?: ReactNode;
  /** Shown for an address that is no generic screen. */
  notFound?: ReactNode;
}

function Screen({
  route,
  basePath,
  loading = <SdDataState state="loading" />,
  forbidden = <SdDataState state="forbidden" />,
}: SdGenericRoutesProps & { route: SdGenericRoute }) {
  const { module, entity, action } = route;
  const { scope } = useGenericRuntime();
  const access = useGenericAccess(scope, module, entity);
  const go = useGenericGo(basePath, module, entity);
  // The hidden actions are known without the permissions.
  if (access.hides(action)) return forbidden;
  if (!access.loaded) return loading;
  // A form lies over the list, so it needs both permissions.
  if (!access.can(action) || (action !== 'configuration' && !access.can('list'))) return forbidden;
  if (action === 'configuration')
    return (
      <Suspense fallback={loading}>
        <GenericConfigurationPage module={module} entity={entity} go={go} />
      </Suspense>
    );
  return <GenericListPage route={route} access={access} go={go} />;
}

/**
 * The generic screens of the current address: list, create, detail, update and configuration. Render it for every
 * address below `<basePath>/generic`.
 */
export function SdGenericRoutes({
  notFound = <SdDataState state="not-found" />,
  ...props
}: SdGenericRoutesProps) {
  const { url } = useNavigation();
  const { basePath } = props;
  const route = useMemo(() => sdGenericRoute(url, basePath), [url, basePath]);
  // Each entity starts with screens of its own.
  return route ? <Screen key={`${route.module}.${route.entity}`} {...props} route={route} /> : notFound;
}
