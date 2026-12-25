// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/services/generic-relation-catalog), MIT.
import type { SdFormGenericCatalog } from '../../../../components/form-generic/index.js';
import { SD_GENERIC_RELATION_CATALOG } from '../core/index.js';
import type { SdGenericDataService } from './generic-data.service.js';

const param = (name: string) => ({
  name,
  label: name,
  required: name === 'module' || name === 'entity',
});

/** The one catalog of the generic form behind every relation select. Its params say which relation. */
export const sdGenericRelationCatalog = (
  data: Pick<SdGenericDataService, 'relationItems'>,
): SdFormGenericCatalog => ({
  id: SD_GENERIC_RELATION_CATALOG,
  label: 'Generic relation',
  params: ['module', 'entity', 'valueField', 'displayField', 'searchFields', 'display'].map(param),
  load: async (params) => data.relationItems(params, {}),
  search: async (term, params) => data.relationItems(params, { term }),
  labels: async (values, params) => data.relationItems(params, { values }),
});
