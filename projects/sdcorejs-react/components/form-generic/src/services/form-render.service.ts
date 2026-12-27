// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/services/form-render.service), MIT.
import { useMemo } from 'react';
import { useSdConfiguration } from '../../../../core/index.js';
import { SdDateTimeService, useSdDateTime } from '../../../../services/date-time/index.js';
import { useFormGeneric } from '../configurations/form-generic.configuration.js';
import type { SdFormGenericField, SdFormGenericOption } from '../models/form-generic-field.model.js';
import { sdSchemaFields } from '../models/form-generic-schema.js';
import type { SdFormGenericSchema } from '../models/form-generic-schema.model.js';
import { sdDisplayValue, type SdFormGenericNumberFormat } from '../rules/form-generic-display.js';
import { sdCatalogKey, sdResolveParams } from '../rules/form-generic-values.js';
import type { FormGenericService } from './form-generic.service.js';

type Entity = Readonly<Record<string, unknown>>;
type Cache = Map<string, Promise<readonly SdFormGenericOption[]>>;

export interface SdFormRenderService {
  /**
   * The text of every field of every entity, by key, as view mode shows it. For lists and exports. Leaves out
   * upload and html fields. A catalog without `labels` is loaded once for its parameters, not once per value.
   */
  viewEntities(schema: SdFormGenericSchema, entities: readonly Entity[]): Promise<Record<string, string>[]>;
}

export function createFormRenderService(
  source: Pick<FormGenericService, 'catalog'>,
  numberFormat?: SdFormGenericNumberFormat,
  dateTime = new SdDateTimeService(),
): SdFormRenderService {
  async function labelsOf(field: SdFormGenericField, value: unknown, entity: Entity, cache: Cache) {
    if ((field.type !== 'select' && field.type !== 'radio') || field.options?.source !== 'catalog')
      return undefined;
    const values = (Array.isArray(value) ? value : [value])
      .filter((item) => item !== undefined && item !== null && item !== '')
      .map(String);
    const catalog = source.catalog(field.options.catalog);
    if (!catalog || !values.length) return undefined;
    const params = sdResolveParams(field.options.params, entity, {});
    // `load` returns the whole list, so only its parameters count. `labels` depends on the values too.
    const key = sdCatalogKey(catalog.id, params) + (catalog.labels ? '|' + values.join(',') : '');
    let pending = cache.get(key);
    if (!pending) {
      pending = Promise.resolve()
        .then(() =>
          catalog.labels
            ? catalog.labels(values, params)
            : catalog.load(params, { field, value: entity, variables: {} }),
        )
        .then((options) => options ?? [])
        .catch((error: unknown) => {
          console.error(error);
          return [];
        });
      cache.set(key, pending);
    }
    const labels: Record<string, string> = {};
    for (const option of await pending)
      if (values.includes(option.value)) labels[option.value] = option.label;
    return labels;
  }

  return {
    async viewEntities(schema, entities) {
      const fields = sdSchemaFields(schema).filter(
        (field) => !!field.key && field.type !== 'upload' && field.type !== 'html',
      );
      const cache: Cache = new Map();
      const dateFormat = (value: unknown, format: string) => dateTime.toFormat(value, format);
      const results: Record<string, string>[] = [];
      for (const entity of entities ?? []) {
        const result: Record<string, string> = {};
        for (const field of fields) {
          const key = field.key as string;
          const value = entity?.[key];
          const labels = await labelsOf(field, value, entity ?? {}, cache);
          result[key] = sdDisplayValue(field, value, { labels, numberFormat, dateFormat });
        }
        results.push(result);
      }
      return results;
    },
  };
}

/** Texts of stored values, with the catalogs of the nearest configuration and the formats of the application. */
export function useSdFormRenderService(): SdFormRenderService {
  const { service } = useFormGeneric();
  const { format } = useSdConfiguration();
  const dateTime = useSdDateTime();
  return useMemo(
    () => createFormRenderService(service, format.number, dateTime),
    [service, format.number, dateTime],
  );
}
