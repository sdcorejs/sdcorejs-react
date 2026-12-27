// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/components/configuration-general), MIT.
import { SdSection } from '../../../../components/section/index.js';
import { useSdI18n } from '../../../../core/index.js';
import { SdCheckbox } from '../../../../forms/checkbox/index.js';
import { SdInput } from '../../../../forms/input/index.js';
import { SdInputNumber } from '../../../../forms/input-number/index.js';
import type {
  SdGenericEnumOption,
  SdGenericProperty,
  SdGenericPropertyValidation,
  SdGenericRelation,
  SdGenericSchema,
} from '../models/index.js';
import { DraftInput } from './draft-input.js';
import { PropertyIdentity } from './property-identity.js';

export interface GenericConfigurationTabProps {
  schema: SdGenericSchema;
  onSchemaChange: (schema: SdGenericSchema) => void;
}

const listOf = (text: string) =>
  text
    .split(',')
    .map((field) => field.trim())
    .filter(Boolean);
const cleanList = (text: string) => listOf(text).join(', ');

function PropertyRow({
  property,
  base,
  onChange,
}: {
  property: SdGenericProperty;
  /** The property as the backend declares it. */
  base: SdGenericProperty | undefined;
  onChange: (property: SdGenericProperty) => void;
}) {
  const { t } = useSdI18n();
  const { key, label, dataType, enums, relation, validation, defaultValue } = property;
  const patch = (change: Partial<SdGenericProperty>) => onChange({ ...property, ...change });
  const patchValidation = (change: Partial<SdGenericPropertyValidation>) =>
    patch({ validation: { ...validation, ...change } });
  const patchEnum = (value: string, change: Partial<SdGenericEnumOption>) =>
    patch({
      enums: enums?.map((option) => (option.value === value ? { ...option, ...change } : option)),
    });
  const patchRelation = (change: Partial<SdGenericRelation>) => {
    if (relation) patch({ relation: { ...relation, ...change } });
  };
  const setDefault = (value: string | number | null) => {
    if (value !== null && value !== '') return patch({ defaultValue: value });
    const next = { ...property };
    delete next.defaultValue;
    onChange(next);
  };
  const defaultField = {
    size: 'sm',
    hideInlineError: true,
    label: t('core.module.generic.field.default-value'),
  } as const;
  return (
    <div
      className="sd-generic-config__row"
      role="group"
      aria-label={label || key}
      data-autoid={'generic-property-' + key}
    >
      <PropertyIdentity property={property}>
        <span>{label || key}</span>
      </PropertyIdentity>
      <SdInput
        size="sm"
        hideInlineError
        label={t('core.module.generic.field.label')}
        model={label}
        onModelChange={(text) => patch({ label: text ?? '' })}
      />
      {dataType === 'number' && !property.multiple ? (
        <SdInputNumber
          {...defaultField}
          model={typeof defaultValue === 'number' ? defaultValue : null}
          onModelChange={setDefault}
        />
      ) : (dataType === 'string' || dataType === 'text') && !property.multiple ? (
        <SdInput
          {...defaultField}
          model={defaultValue === undefined || defaultValue === null ? '' : String(defaultValue)}
          onModelChange={setDefault}
        />
      ) : (
        <span />
      )}
      <div className="sd-generic-config__flags">
        <SdCheckbox
          label={t('core.module.generic.field.required')}
          model={!!validation?.required}
          onModelChange={(on) => patchValidation({ required: on ? true : undefined })}
        />
        {!property.system && (
          <>
            {/* A configuration cannot open what the backend closes. */}
            <SdCheckbox
              label={t('core.module.generic.field.insertable')}
              model={property.insertable !== false}
              disabled={base?.insertable === false}
              onModelChange={(on) => patch({ insertable: !!on })}
            />
            <SdCheckbox
              label={t('core.module.generic.field.updatable')}
              model={property.updatable !== false}
              disabled={base?.updatable === false}
              onModelChange={(on) => patch({ updatable: !!on })}
            />
          </>
        )}
      </div>
      {dataType === 'enum' && !!enums?.length && (
        <div className="sd-generic-config__sub">
          {enums.map((option) => (
            <div
              key={option.value}
              className="sd-generic-config__option"
              role="group"
              aria-label={option.value}
            >
              <span className="sd-generic-config__value">{option.value}</span>
              <SdInput
                size="sm"
                hideInlineError
                label={t('core.module.generic.field.enum-label')}
                model={option.label}
                onModelChange={(text) => patchEnum(option.value, { label: text ?? '' })}
              />
              <SdInput
                size="sm"
                hideInlineError
                label={t('core.module.generic.field.color')}
                model={option.color}
                onModelChange={(text) => patchEnum(option.value, { color: text || undefined })}
              />
            </div>
          ))}
        </div>
      )}
      {dataType === 'relation' && relation && (
        <div className="sd-generic-config__sub">
          <div className="sd-generic-config__fields">
            <SdInput
              size="sm"
              hideInlineError
              label={t('core.module.generic.field.display')}
              model={relation.display}
              onModelChange={(text) => patchRelation({ display: text ?? '' })}
            />
            {/* An empty list is stored: it replaces the fields of the backend. */}
            <DraftInput
              label={t('core.module.generic.field.search-fields')}
              text={relation.searchFields?.join(', ') ?? ''}
              clean={cleanList}
              onChange={(text) => patchRelation({ searchFields: listOf(text) })}
            />
          </div>
        </div>
      )}
    </div>
  );
}

/** The tab "General": how each property is called, and what the forms do with it. Key and data type cannot change. */
export function ConfigurationGeneral({
  schema,
  base,
  onSchemaChange,
}: GenericConfigurationTabProps & { base: SdGenericSchema }) {
  const { t } = useSdI18n();
  const { general } = schema;
  const setGeneral = (change: Partial<SdGenericSchema['general']>) =>
    onSchemaChange({ ...schema, general: { ...general, ...change } });
  return (
    <div className="sd-generic-config">
      <SdSection title={t('core.module.generic.configuration.section.entity')}>
        <div className="sd-generic-config__fields sd-generic-config__fields--top">
          <SdInput
            size="sm"
            hideInlineError
            label={t('core.module.generic.field.label')}
            model={general.label}
            onModelChange={(text) => setGeneral({ label: text ?? '' })}
          />
        </div>
      </SdSection>
      <SdSection title={t('core.module.generic.configuration.section.properties')}>
        <div className="sd-generic-config__rows" data-grid="properties">
          {general.properties.map((property) => (
            <PropertyRow
              key={property.key}
              property={property}
              base={base.general.properties.find(({ key }) => key === property.key)}
              onChange={(next) =>
                setGeneral({
                  properties: general.properties.map((item) => (item.key === property.key ? next : item)),
                })
              }
            />
          ))}
        </div>
      </SdSection>
    </div>
  );
}
