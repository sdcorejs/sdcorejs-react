// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/services/generic-schema.service), MIT.
import { sdGenericBlocksLoad, sdGenericMergeSchema, validateSdGenericSchema } from '../core/index.js';
import type {
  SdGenericAdapter,
  SdGenericSchema,
  SdGenericSchemaIssue,
  SdGenericSchemaStore,
} from '../models/index.js';
import type { SdGenericScope } from '../registry/generic-scope.js';
import { SdGenericLocalStore } from './generic-configuration-store.js';

export interface SdGenericResolvedSchema {
  /** Effective schema used by every screen. */
  schema: SdGenericSchema;
  /** Default configuration: the adapter schema after `schema` of the entity configuration. */
  base: SdGenericSchema;
  /** The stored configuration was rejected and the default one is in use. */
  invalid: boolean;
  issues: SdGenericSchemaIssue[];
  /** Stored property keys that the backend no longer has. */
  removed: string[];
  /** Backend property keys that the stored configuration does not know yet. */
  added: string[];
}

/**
 * Copy of a stored configuration without `list.externalFilters`. External filters are declared in code (backend
 * schema or entity configuration), so a stored configuration neither carries nor contributes them.
 * Anything that is not a configuration object is returned unchanged for the validator to report.
 */
function withoutExternalFilters<T>(configuration: T): T {
  const list = (configuration as { list?: unknown } | null)?.list;
  if (!list || typeof list !== 'object' || Array.isArray(list) || !('externalFilters' in list))
    return configuration;
  const rest: Record<string, unknown> = { ...list };
  delete rest['externalFilters'];
  return { ...(configuration as object), list: rest } as T;
}

/**
 * Owns the effective schema of each entity: adapter schema -> entity schema function -> stored
 * configuration (validated, then merged). It is the only caller of `adapter.schema` and of the schema store.
 */
export class SdGenericSchemaService {
  readonly #scope: SdGenericScope;
  readonly #cache = new Map<string, Promise<SdGenericResolvedSchema>>();
  readonly #loaded = new Map<string, SdGenericResolvedSchema>();

  constructor(scope: SdGenericScope) {
    this.#scope = scope;
  }

  /** The schema when it is there already, so that a screen does not start with a loading state. */
  peek(module: string, entity: string): SdGenericResolvedSchema | undefined {
    return this.#loaded.get(`${module}.${entity}`);
  }

  resolve(module: string, entity: string): Promise<SdGenericResolvedSchema> {
    const key = `${module}.${entity}`;
    let pending = this.#cache.get(key);
    if (!pending) {
      const load = this.#load(module, entity);
      pending = load;
      this.#cache.set(key, load);
      load.then(
        (schema) => {
          // A configuration saved meanwhile dropped this answer.
          if (this.#cache.get(key) === load) this.#loaded.set(key, schema);
        },
        // A failed load does not stay, so the next visit tries again.
        () => {
          if (this.#cache.get(key) === load) this.#cache.delete(key);
        },
      );
    }
    return pending;
  }

  /** Validates, stores and drops the cached schema of the entity; returns the issues when it refuses to save. */
  async save(module: string, entity: string, schema: SdGenericSchema): Promise<SdGenericSchemaIssue[]> {
    const { base } = await this.resolve(module, entity);
    const configuration = withoutExternalFilters(schema);
    const issues = validateSdGenericSchema(configuration, base);
    if (issues.length) return issues;
    await this.#store(this.#scope.requireAdapter(module)).set(entity, configuration);
    this.invalidate(module, entity);
    return [];
  }

  invalidate(module: string, entity: string): void {
    this.#cache.delete(`${module}.${entity}`);
    this.#loaded.delete(`${module}.${entity}`);
  }

  async #load(module: string, entity: string): Promise<SdGenericResolvedSchema> {
    const adapter = this.#scope.requireAdapter(module);
    const config = this.#scope.entity(module, entity);
    let base = await adapter.schema(entity);
    if (config?.schema) base = await config.schema(structuredClone(base));
    const stored = withoutExternalFilters(await this.#store(adapter).get(entity));
    if (stored === null || stored === undefined)
      return { schema: base, base, invalid: false, issues: [], removed: [], added: [] };
    const issues = validateSdGenericSchema(stored, base);
    if (issues.some(sdGenericBlocksLoad)) {
      console.warn(
        `SdGeneric: the stored configuration of ${module}.${entity} is invalid; the default configuration is in use.`,
        issues,
      );
      return { schema: base, base, invalid: true, issues, removed: [], added: [] };
    }
    try {
      const merged = sdGenericMergeSchema(stored, base);
      return {
        schema: merged.schema,
        base,
        invalid: false,
        issues,
        removed: merged.removed,
        added: merged.added,
      };
    } catch (error) {
      // A configuration the validator did not foresee must still fall back to the default one.
      const issue: SdGenericSchemaIssue = {
        code: 'shape',
        severity: 'error',
        path: '$',
        message: `The configuration cannot be merged: ${String(error)}`,
      };
      console.warn(
        `SdGeneric: the stored configuration of ${module}.${entity} is invalid; the default configuration is in use.`,
        [issue],
      );
      return { schema: base, base, invalid: true, issues: [...issues, issue], removed: [], added: [] };
    }
  }

  #store(adapter: SdGenericAdapter): SdGenericSchemaStore {
    return adapter.schemaStore ?? new SdGenericLocalStore(adapter.module);
  }
}
