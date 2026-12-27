// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/registry/provide-sd-generic), MIT.
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { SdFormGenericConfig } from '../../../../components/form-generic/index.js';
import type { SdGenericConfiguration, SdGenericEntityConfiguration } from '../models/index.js';
import {
  SdGenericDataService,
  SdGenericImportService,
  SdGenericSchemaService,
  sdGenericRelationCatalog,
} from '../services/index.js';
import { SdGenericScope } from './generic-scope.js';

/** What the screens of the module share below one provider. */
export interface SdGenericRuntime {
  readonly scope: SdGenericScope;
  readonly schemas: SdGenericSchemaService;
  readonly data: SdGenericDataService;
  readonly importer: SdGenericImportService;
  /** The catalog behind the relation fields of the forms. */
  readonly forms: SdFormGenericConfig;
}

export function createGenericRuntime(scope: SdGenericScope): SdGenericRuntime {
  const data = new SdGenericDataService(scope);
  return {
    scope,
    data,
    schemas: new SdGenericSchemaService(scope),
    importer: new SdGenericImportService(data),
    forms: { catalogs: [sdGenericRelationCatalog(data)] },
  };
}

const GenericContext = createContext<SdGenericRuntime | null>(null);

export interface SdGenericProviderProps {
  /** The adapters of the backends, and the switch of the permission checks. Keep the object outside the component. */
  configuration?: Partial<SdGenericConfiguration>;
  /** What the application changes about single entities, in code. Keep the list outside the component. */
  entities?: readonly SdGenericEntityConfiguration[];
  children?: ReactNode;
}

/**
 * Connect backends to the generic screens. Providers can lie inside each other: a lookup starts at the nearest one, so a
 * part of the application can override what the application declares. New objects start over with empty caches.
 */
export function SdGenericProvider({ configuration, entities, children }: SdGenericProviderProps) {
  const parent = useContext(GenericContext)?.scope ?? null;
  const runtime = useMemo(
    () => createGenericRuntime(new SdGenericScope(configuration, entities, parent)),
    [configuration, entities, parent],
  );
  return <GenericContext.Provider value={runtime}>{children}</GenericContext.Provider>;
}

export function useGenericRuntime(): SdGenericRuntime {
  const runtime = useContext(GenericContext);
  if (!runtime) throw new Error('The generic screens require SdGenericProvider');
  return runtime;
}
