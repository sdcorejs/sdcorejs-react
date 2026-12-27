// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-render/form-render-catalog), MIT.
import type {
  SdFormGenericCatalog,
  SdFormGenericCatalogContext,
  SdFormGenericCatalogItem,
} from '../models/form-generic-config.model.js';
import { sdCatalogKey } from '../rules/form-generic-values.js';
import type { FormGenericService } from '../services/form-generic.service.js';

type Params = Record<string, unknown>;

/** The catalogs for one form. It keeps what `load` returned, so two forms never share data. */
export class FormRenderCatalog {
  readonly #source: Pick<FormGenericService, 'catalog'>;
  readonly #cache = new Map<string, Promise<SdFormGenericCatalogItem[]>>();
  readonly #warned = new Set<string>();

  constructor(source: Pick<FormGenericService, 'catalog'>) {
    this.#source = source;
  }

  catalog(id: string): SdFormGenericCatalog | undefined {
    const catalog = this.#source.catalog(id);
    if (!catalog && !this.#warned.has(id)) {
      this.#warned.add(id);
      console.warn(
        `[SdFormRender] The catalog "${id}" is not in the catalogs of SD_FORM_GENERIC_CONFIGURATION.`,
      );
    }
    return catalog;
  }

  load(
    id: string,
    params: Params,
    context: SdFormGenericCatalogContext,
  ): Promise<SdFormGenericCatalogItem[]> {
    const catalog = this.catalog(id);
    if (!catalog) return Promise.resolve([]);
    const key = sdCatalogKey(id, params);
    const cached = this.#cache.get(key);
    if (cached) return cached;
    const pending = Promise.resolve()
      .then(() => catalog.load(params, context))
      .then((items) => items ?? []);
    this.#cache.set(key, pending);
    // The next call tries again after a failure.
    pending.catch(() => this.#cache.delete(key));
    return pending;
  }

  async search(
    id: string,
    term: string,
    params: Params,
    context: SdFormGenericCatalogContext,
  ): Promise<SdFormGenericCatalogItem[]> {
    const catalog = this.catalog(id);
    if (!catalog?.search) return this.load(id, params, context);
    return (await catalog.search(term, params, context)) ?? [];
  }

  /** The labels of chosen values: from `labels` of the catalog, or else out of the whole list. */
  async labels(
    id: string,
    values: readonly string[],
    params: Params,
    context: SdFormGenericCatalogContext,
  ): Promise<Record<string, string>> {
    const catalog = this.catalog(id);
    if (!catalog || !values.length) return {};
    const options = catalog.labels
      ? await catalog.labels([...values], params)
      : await this.load(id, params, context);
    const labels: Record<string, string> = {};
    for (const option of options ?? [])
      if (values.includes(option.value)) labels[option.value] = option.label;
    return labels;
  }
}
