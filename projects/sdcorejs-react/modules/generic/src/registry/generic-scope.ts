// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/registry/generic-registry), MIT.
import type {
  SdGenericAdapter,
  SdGenericConfiguration,
  SdGenericEntityConfiguration,
} from '../models/index.js';

const entityKey = (module: string, entity: string) => `${module}.${entity}`;

/**
 * What one `SdGenericProvider` registers, with a link to the scope of the provider around it. A lookup starts at the
 * nearest scope and goes outwards, so a part of the application can override what the application declares.
 */
export class SdGenericScope {
  readonly #adapters = new Map<string, SdGenericAdapter>();
  readonly #entities = new Map<string, SdGenericEntityConfiguration>();

  /** @throws Error when a module or an entity is registered twice in this scope. */
  constructor(
    configuration: Partial<SdGenericConfiguration> = {},
    entities: readonly SdGenericEntityConfiguration[] = [],
    readonly parent: SdGenericScope | null = null,
  ) {
    for (const adapter of configuration.adapters ?? []) {
      // Two adapters for one module in the same place are ambiguous.
      if (this.#adapters.has(adapter.module))
        throw new Error(
          `SdGeneric: the module "${adapter.module}" is registered twice in the same provider.`,
        );
      this.#adapters.set(adapter.module, adapter);
    }
    for (const entity of entities) {
      const key = entityKey(entity.module, entity.entity);
      if (this.#entities.has(key))
        throw new Error(`SdGeneric: the entity "${key}" is configured twice in the same provider.`);
      this.#entities.set(key, entity);
    }
    this.permission = configuration.permission;
  }
  readonly permission: boolean | undefined;

  adapter(module: string): SdGenericAdapter | undefined {
    return this.#adapters.get(module) ?? this.parent?.adapter(module);
  }

  /** Like `adapter`, for a caller that cannot go on without one. */
  requireAdapter(module: string): SdGenericAdapter {
    const adapter = this.adapter(module);
    if (!adapter) throw new Error(`SdGeneric: no adapter is registered for the module "${module}".`);
    return adapter;
  }

  entity(module: string, entity: string): SdGenericEntityConfiguration | undefined {
    return this.#entities.get(entityKey(module, entity)) ?? this.parent?.entity(module, entity);
  }

  /** `permission` of the nearest scope that declares it, and `true` when none does. */
  permissionEnabled(): boolean {
    return this.permission ?? this.parent?.permissionEnabled() ?? true;
  }
}
