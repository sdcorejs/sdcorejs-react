// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/components/configuration-form), MIT.
import { useMemo, useState } from 'react';
import { SdButton } from '../../../../components/button/index.js';
import { SdFormBuilder, type SdFormGenericSchema } from '../../../../components/form-generic/index.js';
import { GlyphPlus } from '../../../../components/icon/src/lucide.js';
import { SdSection } from '../../../../components/section/index.js';
import { useSdI18n } from '../../../../core/index.js';
import { SdCheckbox } from '../../../../forms/checkbox/index.js';
import { SdInput } from '../../../../forms/input/index.js';
import { SdSegmentedComponent } from '../../../../forms/segmented/index.js';
import {
  sdGenericBuildForm,
  sdGenericCanInsert,
  sdGenericCanUpdate,
  sdGenericFieldType,
} from '../core/index.js';
import type {
  SdGenericFormAction,
  SdGenericFormSection,
  SdGenericProperty,
  SdGenericSchema,
} from '../models/index.js';
import type { GenericConfigurationTabProps } from './configuration-general.js';

/** The builder needs an id of its own for each element. */
const newField = (property: SdGenericProperty) => ({
  id: `${property.key}-${Date.now().toString(36)}`,
  key: property.key,
  type: sdGenericFieldType(property),
  label: property.label,
});

const ACTIONS: readonly SdGenericFormAction[] = ['detail', 'create', 'update'];

const fieldKeys = (form: SdFormGenericSchema): Set<string> => {
  const keys = new Set<string>();
  const visit = (elements: unknown) => {
    for (const element of Array.isArray(elements) ? elements : []) {
      const node = element as Record<string, unknown>;
      if (node['type'] === 'group') visit(node['elements']);
      else if (typeof node['key'] === 'string') keys.add(node['key']);
    }
  };
  for (const page of form.pages ?? []) visit(page.elements);
  return keys;
};

/** The layout of a form: the stored one, or the one the screens would build today. */
const layoutOf = (schema: SdGenericSchema, action: SdGenericFormAction): SdFormGenericSchema =>
  schema[action]?.form ??
  (action === 'detail' ? undefined : schema.detail?.form) ??
  sdGenericBuildForm(schema, action);

/** Properties that the form may have and does not have yet. */
export const missingProperties = (
  schema: SdGenericSchema,
  action: SdGenericFormAction,
): SdGenericProperty[] => {
  const placed = fieldKeys(layoutOf(schema, action));
  return schema.general.properties.filter(
    (property) =>
      !placed.has(property.key) &&
      (action === 'create'
        ? sdGenericCanInsert(property)
        : action === 'update'
          ? sdGenericCanUpdate(property)
          : true),
  );
};

/**
 * The tab "Form": the layout of the three forms in the form builder, and the properties that are not placed yet. Adding
 * one gives the builder another form, so its history and its selection start again.
 */
export function ConfigurationForm({ schema, onSchemaChange }: GenericConfigurationTabProps) {
  const { t } = useSdI18n();
  const [action, setAction] = useState<SdGenericFormAction>('detail');
  const section = schema[action];
  const sameAsDetail = action !== 'detail' && !section?.form;
  const layout = useMemo(() => layoutOf(schema, action), [schema, action]);
  const missing = sameAsDetail ? [] : missingProperties(schema, action);
  const setSection = (change: Partial<SdGenericFormSection>) => {
    const next = { ...section, ...change };
    if (!next.form) delete next.form;
    onSchemaChange({ ...schema, [action]: next });
  };
  const add = (property: SdGenericProperty) => {
    const form = structuredClone(layout);
    const pages = form.pages.length ? form.pages : [{ id: 'main', elements: [] }];
    (pages.at(-1)!.elements as unknown[]).push(newField(property));
    setSection({ form: { ...form, pages } as SdFormGenericSchema });
  };
  return (
    <div className="sd-generic-config">
      <SdSection title={t('core.module.generic.configuration.section.layout')}>
        <div className="sd-generic-config__fields sd-generic-config__fields--top">
          <SdSegmentedComponent
            autoId="generic-form-action"
            ariaLabel={t('core.module.generic.configuration.tab.form')}
            items={ACTIONS.map((value) => ({
              value,
              label: t(`core.module.generic.configuration.form.${value}`),
            }))}
            model={action}
            onModelChange={(value) => {
              const next = ACTIONS.find((item) => item === value);
              if (next) setAction(next);
            }}
          />
          <SdInput
            size="sm"
            hideInlineError
            label={t('core.module.generic.field.title')}
            model={section?.title}
            onModelChange={(text) => setSection({ title: text || undefined })}
          />
          {action !== 'detail' && (
            <SdCheckbox
              label={t('core.module.generic.configuration.form.same-as-detail')}
              model={sameAsDetail}
              onModelChange={(same) => setSection({ form: same ? undefined : structuredClone(layout) })}
            />
          )}
        </div>
        {!!missing.length && (
          <div className="sd-generic-config__sub sd-generic-config__missing">
            <span className="sd-generic-config__caption">
              {t('core.module.generic.configuration.form.properties')}
            </span>
            <div className="sd-generic__buttons">
              {missing.map((property) => (
                <SdButton
                  key={property.key}
                  autoId={'generic-form-add-' + property.key}
                  prefixIcon={<GlyphPlus />}
                  title={t('core.module.generic.configuration.form.add', {
                    label: property.label || property.key,
                  })}
                  onClick={() => add(property)}
                />
              ))}
            </div>
          </div>
        )}
      </SdSection>
      {!sameAsDetail && (
        <SdFormBuilder key={action} schema={layout} onSchemaChange={(form) => setSection({ form })} />
      )}
    </div>
  );
}
