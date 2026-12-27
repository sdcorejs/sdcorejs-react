// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/services/form-generic.service), MIT.
import type {
  SdFormGenericCatalog,
  SdFormGenericConfig,
  SdFormGenericHtmlDefinition,
  SdFormGenericTemplate,
  SdFormGenericValidator,
} from '../models/form-generic-config.model.js';

/** Reads the configuration for the form and the builder. What belongs to one form is in `FormRenderCatalog`. */
export class FormGenericService {
  readonly #config: SdFormGenericConfig;
  #definitions?: Promise<SdFormGenericHtmlDefinition[]>;

  constructor(config: SdFormGenericConfig) {
    this.#config = config;
  }

  get catalogs(): readonly SdFormGenericCatalog[] {
    return this.#config.catalogs ?? [];
  }
  get templates(): readonly SdFormGenericTemplate[] {
    return this.#config.templates ?? [];
  }
  get validators(): readonly SdFormGenericValidator[] {
    return this.#config.validators ?? [];
  }

  catalog(id: string | null | undefined): SdFormGenericCatalog | undefined {
    return id ? this.catalogs.find((catalog) => catalog.id === id) : undefined;
  }

  /** The html definitions. A function of the application is called once, and again only after it failed. */
  htmlDefinitions(): Promise<SdFormGenericHtmlDefinition[]> {
    this.#definitions ??= Promise.resolve()
      .then(() => {
        const source = this.#config.htmlDefinitions;
        return typeof source === 'function' ? source() : source;
      })
      .then((definitions) => definitions ?? [])
      .catch((error: unknown) => {
        console.error(error);
        this.#definitions = undefined;
        return [];
      });
    return this.#definitions;
  }

  async htmlDefinition(id: string | null | undefined): Promise<SdFormGenericHtmlDefinition | undefined> {
    if (!id) return undefined;
    return (await this.htmlDefinitions()).find((definition) => definition.id === id);
  }

  /** The content of an html definition: its own text, or what `content(params)` of a query returns. */
  async htmlContent(id: string | null | undefined, params: Record<string, unknown> = {}): Promise<string> {
    const definition = await this.htmlDefinition(id);
    if (!definition) return '';
    if (definition.type === 'static') return definition.content ?? '';
    try {
      return (await definition.content(params)) ?? '';
    } catch (error) {
      console.error(error);
      return '';
    }
  }
}
