// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/core/generic-property-icon), MIT.
import { SD_DATA_TYPE_ICON, type SdDataTypeIconKey } from '../../../../modules/icon/index.js';
import type { SdGenericProperty } from '../models/index.js';

const STRING_FORMATS = new Set<SdDataTypeIconKey>(['email', 'phone', 'url', 'password']);
const NUMBER_FORMATS = new Set<SdDataTypeIconKey>(['integer', 'decimal', 'currency', 'percent']);

/**
 * Key of the shared data-type icon set (`@sdcorejs/angular/modules/icon`) for a property.
 * `relation` and `file` keep one icon whether or not they hold several values; a format that does not belong
 * to the data type is ignored. A data type outside the set has no key: the backend schema is not validated.
 */
export function sdGenericPropertyIconKey(
  property: Pick<SdGenericProperty, 'dataType' | 'format' | 'multiple'>,
): SdDataTypeIconKey | undefined {
  const format = property.format as SdDataTypeIconKey | undefined;
  switch (property.dataType) {
    case 'string':
      if (property.multiple) return 'string-multiple';
      return format && STRING_FORMATS.has(format) ? format : 'string';
    case 'number':
      return format && NUMBER_FORMATS.has(format) ? format : 'number';
    case 'enum':
      return property.multiple ? 'enum-multiple' : 'enum';
    default:
      return Object.hasOwn(SD_DATA_TYPE_ICON, property.dataType) ? property.dataType : undefined;
  }
}
