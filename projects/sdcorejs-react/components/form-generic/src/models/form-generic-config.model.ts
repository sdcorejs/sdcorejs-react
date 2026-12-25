// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/models/form-generic-config.model), MIT.
import type {
  SdFormGenericField,
  SdFormGenericHtml,
  SdFormGenericOption,
} from './form-generic-field.model.js';

/** An item of a catalog. `data` holds extra values that `fill` reads (`item.data[from]`). */
export interface SdFormGenericCatalogItem<
  TData extends Record<string, unknown> = Record<string, unknown>,
> extends SdFormGenericOption {
  data?: TData;
}

/** What the callbacks of the portal receive. Read only. */
export interface SdFormGenericCatalogContext {
  field: SdFormGenericField;
  value: Readonly<Record<string, unknown>>;
  variables: Readonly<Record<string, unknown>>;
}

/** A source of choices that the portal registers. The components never call an API themselves. */
export interface SdFormGenericCatalog {
  id: string;
  label: string;
  /** The parameters the catalog takes. The builder uses them to edit `options.params`. */
  params?: { name: string; label: string; required?: boolean }[];
  /** The properties of `item.data` that `options.fill` can read. */
  fields?: { name: string; label: string }[];
  load: (
    params: Record<string, unknown>,
    context: SdFormGenericCatalogContext,
  ) => Promise<SdFormGenericCatalogItem[]>;
  /** When present, a select searches by text in place of loading everything. */
  search?: (
    term: string,
    params: Record<string, unknown>,
    context: SdFormGenericCatalogContext,
  ) => Promise<SdFormGenericCatalogItem[]>;
  /**
   * When present, gives the labels of the chosen values in view mode and `viewEntities`, in place of `load`.
   */
  labels?: (values: string[], params: Record<string, unknown>) => Promise<SdFormGenericOption[]>;
}

/** A ready-made field that the builder offers. */
export interface SdFormGenericTemplate {
  id: string;
  label: string;
  field: Exclude<SdFormGenericField, SdFormGenericHtml>;
}

interface SdFormGenericHtmlDefinitionBase {
  id: string;
  label: string;
  /** Variables put in place of `${key}` in the content. Entered in the builder. */
  variables?: { key: string; label: string; value?: string }[];
}

export interface SdFormGenericHtmlStaticDefinition extends SdFormGenericHtmlDefinitionBase {
  type: 'static';
  content: string;
}

export interface SdFormGenericHtmlQueryDefinition extends SdFormGenericHtmlDefinitionBase {
  type: 'query';
  /** The parameters that `content` takes. An html field gives them values with `query`. */
  params: { name: string; label: string }[];
  content: (params: Record<string, unknown>) => Promise<string>;
}

export type SdFormGenericHtmlDefinition =
  SdFormGenericHtmlStaticDefinition | SdFormGenericHtmlQueryDefinition;

/** A function for a form-level validation `{ type: 'function', validator: id }`. */
export interface SdFormGenericValidator {
  id: string;
  label: string;
  /** Return a message (it may hold HTML) for a failure, and `null`, `undefined` or `''` for success. */
  validate: (
    value: Readonly<Record<string, unknown>>,
  ) => Promise<string | null | undefined> | string | null | undefined;
}

type SdFormGenericMaybeAsyncList<T> = T[] | (() => T[] | Promise<T[]>);

/** What the portal registers for the generic form. */
export interface SdFormGenericConfig {
  catalogs?: SdFormGenericCatalog[];
  templates?: SdFormGenericTemplate[];
  htmlDefinitions?: SdFormGenericMaybeAsyncList<SdFormGenericHtmlDefinition>;
  validators?: SdFormGenericValidator[];
  /** Overrides parts of `SD_FORM_GENERIC_BREAKPOINTS` (px, the width of the form). */
  breakpoints?: { tablet?: number; desktop?: number };
}
