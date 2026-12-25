// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/components/configuration-import), MIT.
import { SdSection } from '../../../../components/section/index.js';
import { useSdI18n } from '../../../../core/index.js';
import { SdCheckbox } from '../../../../forms/checkbox/index.js';
import { SdSelect } from '../../../../forms/select/index.js';
import { sdGenericImportable, sdGenericImportColumns } from '../core/index.js';
import type { SdGenericImportColumn, SdGenericImportSection } from '../models/index.js';
import type { GenericConfigurationTabProps } from './configuration-general.js';
import { DraftInput } from './draft-input.js';
import { PropertyIdentity } from './property-identity.js';

const trim = (text: string) => text.trim();

/** The tab "Import": the columns of the file, how a relation finds its record, and the key of existing records. */
export function ConfigurationImport({ schema, onSchemaChange }: GenericConfigurationTabProps) {
  const { t } = useSdI18n();
  const infos = sdGenericImportColumns(schema);
  const columns: SdGenericImportColumn[] = infos.map(({ key, matchField }) => ({
    key,
    ...(matchField ? { matchField } : {}),
  }));
  const setImport = (change: Partial<SdGenericImportSection>) => {
    const next = { ...schema.import, ...change };
    if (!next.upsertKey) delete next.upsertKey;
    onSchemaChange({ ...schema, import: next });
  };
  return (
    <div className="sd-generic-config">
      <SdSection title={t('core.module.generic.configuration.section.upsert')}>
        <div className="sd-generic-config__hint">{t('core.module.generic.configuration.upsert-hint')}</div>
        <div className="sd-generic-config__fields sd-generic-config__fields--top">
          <SdSelect
            size="sm"
            hideInlineError
            valueField="value"
            displayField="display"
            label={t('core.module.generic.field.upsert-key')}
            // Several values in one cell cannot name one record.
            items={infos
              .filter(({ property }) => !property.multiple)
              .map(({ key, property }) => ({ value: key, display: property.label || key }))}
            model={schema.import?.upsertKey}
            onModelChange={(key) => setImport({ upsertKey: typeof key === 'string' ? key : undefined })}
          />
        </div>
      </SdSection>
      <SdSection title={t('core.module.generic.configuration.section.import-columns')}>
        <div className="sd-generic-config__rows" data-grid="import">
          {schema.general.properties.filter(sdGenericImportable).map((property) => {
            const { key } = property;
            const label = property.label || key;
            const column = columns.find((item) => item.key === key);
            return (
              <div
                key={key}
                className="sd-generic-config__row"
                role="group"
                aria-label={label}
                data-autoid={'generic-import-' + key}
              >
                <PropertyIdentity property={property}>
                  <SdCheckbox
                    label={label}
                    model={!!column}
                    onModelChange={(on) =>
                      setImport({
                        columns: on ? [...columns, { key }] : columns.filter((item) => item !== column),
                      })
                    }
                  />
                </PropertyIdentity>
                {column && property.dataType === 'relation' && (
                  <DraftInput
                    label={t('core.module.generic.field.match-field')}
                    text={column.matchField ?? ''}
                    clean={trim}
                    onChange={(matchField) =>
                      setImport({
                        columns: columns.map((item) =>
                          item === column ? { key, ...(matchField ? { matchField } : {}) } : item,
                        ),
                      })
                    }
                  />
                )}
              </div>
            );
          })}
        </div>
      </SdSection>
    </div>
  );
}
