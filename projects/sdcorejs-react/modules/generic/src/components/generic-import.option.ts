// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/components/import-dialog), MIT.
import type { SdImportExcelOption } from '../../../../components/import-excel/index.js';
import type { SdI18n } from '../../../../core/index.js';
import type { I18nKey } from '../../../../i18n/index.js';
import type { SdNotifyService } from '../../../../services/notify/index.js';
import type { SdGenericImportCellError } from '../core/index.js';
import type { SdGenericSchema } from '../models/index.js';
import type { SdGenericImportService } from '../services/index.js';

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
/** SdImportExcel reads the messages of a row as HTML. Text of a file or of the backend has to stay text. */
const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (character) => ESCAPES[character]!);

const CELL_MESSAGES: Record<SdGenericImportCellError['code'], I18nKey> = {
  'relation-not-found': 'core.module.generic.import.not-found',
  'enum-unknown': 'core.module.generic.import.enum-unknown',
  'number-invalid': 'core.module.generic.import.number-invalid',
  'match-ambiguous': 'core.module.generic.import.match-ambiguous',
};

/** Excel import of one entity: the template has the import columns, and the rows are saved like the forms save. */
export function genericImportOption({
  schema,
  importer,
  t,
  notify,
  onImported,
}: {
  schema: SdGenericSchema;
  importer: Pick<SdGenericImportService, 'columns' | 'run'>;
  t: SdI18n['t'];
  notify: Pick<SdNotifyService, 'success'>;
  /** An import saved at least one row. */
  onImported: () => void;
}): SdImportExcelOption {
  const { module, entity, general } = schema;
  const messageFor = ({ key, code, value }: SdGenericImportCellError) =>
    t(CELL_MESSAGES[code], {
      label: general.properties.find((property) => property.key === key)?.label ?? key,
      value: String(value),
    });
  return {
    title: t('core.module.generic.import.title', { label: general.label }),
    fileName: `${module}-${entity}`,
    columns: importer.columns(schema).map(({ key, property }) => ({
      field: key,
      title: property.label,
      type: property.dataType === 'number' ? ('number' as const) : ('string' as const),
      required: !!property.validation?.required,
      ...(property.dataType === 'enum'
        ? { description: (property.enums ?? []).map(({ label }) => label).join(', ') }
        : {}),
    })),
    async accept(items) {
      const results = await importer.run(schema, items);
      const created = results.filter(({ status }) => status === 'created').length;
      const updated = results.filter(({ status }) => status === 'updated').length;
      if (created + updated) {
        notify.success(
          `${t('core.module.generic.import.created')}: ${created} · ${t('core.module.generic.import.updated')}: ${updated}`,
        );
        onImported();
      }
      return results
        .filter(({ status }) => status === 'error')
        .map(({ index, message, errors }) => ({
          idx: index,
          errorMessage: escapeHtml(message ?? errors.map(messageFor).join('; ')),
        }));
    },
  };
}
