// Adapted from SDCoreJS Angular v19 at 085d4788d (the entity resolvers of modules/pattern/features), MIT.
import type { ReactNode } from 'react';
import { SdDataState } from '../../../../../components/data-state/index.js';
import { SdApiHttpError } from '../../../../../services/api/index.js';
import { apiErrorStatus } from '../../utils/api-error.js';
import { useResource, type Resource } from '../../utils/use-resource.js';
import { PatternFailure } from './failure.js';

export interface PatternRecordProps<T> {
  /** Another key reads another record and starts the screen again. */
  recordKey: string;
  load: (signal: AbortSignal) => Promise<T>;
  /** Shown while the record loads. */
  loading?: ReactNode;
  children: (record: T, resource: Resource<T>) => ReactNode;
}

/** Reads the record of a screen before the screen opens. A failure (404, 403, no answer) takes its place. */
export function PatternRecord<T>({ recordKey, load, loading, children }: PatternRecordProps<T>) {
  const resource = useResource(recordKey, load);
  if (resource.state === 'loading' && resource.value === undefined)
    return loading ?? <SdDataState state="loading" fullPage />;
  if (resource.state === 'error') {
    const status = apiErrorStatus(resource.error);
    if (status === 404) return <PatternFailure kind="not-found" />;
    if (status === 403) return <PatternFailure kind="forbidden" />;
    return <PatternFailure kind="unavailable" retry={resource.reload} />;
  }
  return children(resource.value as T, resource);
}

/** The record must be the one of the address. Anything else counts as not found. */
export async function recordOf<T extends { readonly id: string }>(
  id: string,
  record: Promise<T | null>,
): Promise<T> {
  const found = await record;
  if (found?.id !== id) throw new SdApiHttpError(404, null);
  return found;
}

/** How long a screen waits for its record. */
export const RECORD_TIMEOUT = 10_000;
