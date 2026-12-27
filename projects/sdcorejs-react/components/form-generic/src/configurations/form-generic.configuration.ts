// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/configurations/form-generic-config.token), MIT.
import { createContext, use, useMemo } from 'react';
import { sdResolveBreakpoints } from '../layout/form-generic-layout.js';
import type { SdFormGenericConfig } from '../models/form-generic-config.model.js';
import { FormGenericService } from '../services/form-generic.service.js';
import type { SdFormGenericBreakpoints } from './form-generic-breakpoints.js';

/**
 * What the application registers for every form and builder below it: catalogs, templates, html definitions,
 * validators and breakpoints. Keep the value outside the component or in a `useMemo`.
 *
 * ```tsx
 * <SD_FORM_GENERIC_CONFIGURATION value={{ catalogs: [departments] }}>
 * ```
 */
export const SD_FORM_GENERIC_CONFIGURATION = createContext<SdFormGenericConfig | undefined>(undefined);

const NOTHING: SdFormGenericConfig = Object.freeze({});
/** One service for each configuration, so that a function with html definitions is called once. */
const services = new WeakMap<SdFormGenericConfig, FormGenericService>();

export function serviceOf(config: SdFormGenericConfig = NOTHING): FormGenericService {
  let service = services.get(config);
  if (!service) services.set(config, (service = new FormGenericService(config)));
  return service;
}

export function useFormGeneric(): { service: FormGenericService; breakpoints: SdFormGenericBreakpoints } {
  const config = use(SD_FORM_GENERIC_CONFIGURATION);
  return useMemo(
    () => ({ service: serviceOf(config), breakpoints: sdResolveBreakpoints(config?.breakpoints) }),
    [config],
  );
}
