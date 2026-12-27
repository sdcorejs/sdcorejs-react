// Adapted from SDCoreJS Angular v19 at 085d4788d (components/api-contract-builder/src/api-contract.configuration), MIT.
import { createContext } from 'react';
import type { SdApiContractScalarDataType } from './api-contract.model.js';

/**
 * One variable of the application that a contract may use as `${env.<key>}`. It declares the variable and never
 * holds its value, so a token does not reach the builder or the saved contract.
 */
export interface SdApiContractEnvironmentVariable {
  type: SdApiContractScalarDataType;
  label?: string;
  description?: string;
  /** A secret, such as a token. The list of sources says so. */
  sensitive?: boolean;
}

export interface SdApiContractConfiguration {
  env: Record<string, SdApiContractEnvironmentVariable>;
}

/** What the builder uses without a configuration. */
export const SD_API_CONTRACT_EMPTY_CONFIGURATION: SdApiContractConfiguration = Object.freeze({
  env: Object.freeze({}),
});

/**
 * The variables for every builder below it. Keep the value outside the component or in a `useMemo`.
 *
 * ```tsx
 * <SD_API_CONTRACT_CONFIGURATION value={{ env: { token: { type: 'string', sensitive: true } } }}>
 * ```
 */
export const SD_API_CONTRACT_CONFIGURATION = createContext<SdApiContractConfiguration | undefined>(undefined);

/** A configuration that is safe to read. */
export function resolveSdApiContractConfiguration(
  configuration: SdApiContractConfiguration | null | undefined,
): SdApiContractConfiguration {
  return configuration?.env && typeof configuration.env === 'object'
    ? configuration
    : SD_API_CONTRACT_EMPTY_CONFIGURATION;
}
