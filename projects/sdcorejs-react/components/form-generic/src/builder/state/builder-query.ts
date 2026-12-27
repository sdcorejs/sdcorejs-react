// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/components/attribute-expression), MIT.
import type { SdQueryBuilderField } from '../../../../query-builder/index.js';
import type { SdFormGenericCatalogItem } from '../../models/form-generic-config.model.js';
import type { SdFormGenericField } from '../../models/form-generic-field.model.js';
import { sdIsField, sdIsGroup } from '../../models/form-generic-schema.js';
import type {
  SdFormGenericPageElement,
  SdFormGenericVariable,
} from '../../models/form-generic-schema.model.js';
import type { FormGenericService } from '../../services/form-generic.service.js';

export interface BuilderQueryLabels {
  readonly yes: string;
  readonly no: string;
  /** Stands before the label of a variable, such as `[Variable] `. */
  readonly variablePrefix?: string;
}
export type CatalogValues = ReadonlyMap<string, readonly { value: string; display: string }[]>;

/** How long the editor of a condition waits for a catalog, in milliseconds. */
export const CATALOG_VALUES_TIMEOUT = 3000;

/** The fields of the elements, also those in groups. */
export const fieldsOf = (elements: readonly SdFormGenericPageElement[]): SdFormGenericField[] =>
  elements.flatMap((element) =>
    sdIsGroup(element) ? (element.elements ?? []).filter(sdIsField) : sdIsField(element) ? [element] : [],
  );

/** The fields that a value or a condition can read: those with a key, but no content and no files. */
export const valueFieldsOf = (elements: readonly SdFormGenericPageElement[]) =>
  fieldsOf(elements).filter((field) => !!field.key && field.type !== 'html' && field.type !== 'upload');

/**
 * What a condition can use: the fields of the form, then its variables. A fixed list brings its labels. A catalog shows the
 * stored value, until its values are known.
 */
export function builderQueryFields(
  elements: readonly SdFormGenericPageElement[],
  variables: readonly SdFormGenericVariable[],
  labels: BuilderQueryLabels,
  catalogValues?: CatalogValues,
): SdQueryBuilderField[] {
  const fields = valueFieldsOf(elements).map((field): SdQueryBuilderField => {
    const key = field.key as string;
    const base = { key, label: field.label || key };
    switch (field.type) {
      case 'number':
        return { ...base, type: 'number' };
      case 'datetime':
        return { ...base, type: field.subtype === 'datetime' ? 'datetime' : 'date' };
      case 'checkbox':
        return { ...base, type: 'boolean', trueLabel: labels.yes, falseLabel: labels.no };
      case 'select':
      case 'radio': {
        const values =
          field.options?.source === 'static'
            ? (field.options.items ?? []).map((item) => ({ value: item.value, display: item.label }))
            : catalogValues?.get(key);
        return values ? { ...base, type: 'values', values: [...values] } : { ...base, type: 'string' };
      }
      default:
        return { ...base, type: 'string' };
    }
  });
  const extra = variables.map(({ key, label }): SdQueryBuilderField => {
    return { key, label: (labels.variablePrefix ?? '') + (label || key), type: 'string' };
  });
  return [...fields, ...extra];
}

function within<T>(work: Promise<T>, limit: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), limit);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/**
 * The values of the catalogs that the fields use, or null when there is none to load. Every catalog loads once, all of them
 * together, and not longer than {@link CATALOG_VALUES_TIMEOUT}. One that fails, is too slow or needs parameters is left out,
 * so the condition takes a typed value there.
 */
export function loadCatalogValues(
  service: FormGenericService,
  elements: readonly SdFormGenericPageElement[],
): Promise<CatalogValues> | null {
  const loads = new Map<string, Promise<{ value: string; display: string }[] | null>>();
  const fields = fieldsOf(elements).flatMap((field) => {
    if ((field.type !== 'select' && field.type !== 'radio') || !field.key) return [];
    const catalog = field.options?.source === 'catalog' ? service.catalog(field.options.catalog) : undefined;
    if (!catalog) return [];
    const load = async () => {
      const items: unknown = await catalog.load({}, { field, value: {}, variables: {} });
      if (!Array.isArray(items)) return null;
      return items
        .filter((item): item is SdFormGenericCatalogItem => !!item && typeof item === 'object')
        .map((item) => ({ value: item.value, display: item.label }));
    };
    const pending = loads.get(catalog.id) ?? within(load(), CATALOG_VALUES_TIMEOUT).catch(() => null);
    loads.set(catalog.id, pending);
    return [{ key: field.key, pending }];
  });
  if (!fields.length) return null;
  return Promise.all(fields.map(async ({ key, pending }) => [key, await pending] as const)).then(
    (entries) => new Map(entries.flatMap(([key, values]) => (values ? [[key, values] as const] : []))),
  );
}
