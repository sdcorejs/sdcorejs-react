// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/inspector/inspector), MIT.
import { useEffect, useState } from 'react';
import { useSdI18n } from '../../../../core/index.js';
import { SdSelect } from '../../../../forms/select/index.js';
import { GlyphTriangleAlert } from '../../../icon/src/lucide.js';
import { useFormGeneric } from '../configurations/form-generic.configuration.js';
import type { SdFormGenericHtmlDefinition } from '../models/form-generic-config.model.js';
import { sdTextSubtype } from '../presets/form-generic-presets.js';
import { SD_FORM_GENERIC_DEFAULT_PRECISION, sdNumberPrecision } from '../rules/form-generic-display.js';
import { Help } from './help.js';
import { Num, Section, Text, useItemEditor } from './inspector-fields.js';
import { KeyEditor, Templates } from './inspector-key.js';
import { Fill, Params } from './mapping.js';
import { OptionsEditor } from './options-editor.js';
import { Pick, type Choice } from './pick.js';
import { useBuilderText } from './state/builder-context.js';
import type { BuilderItem } from './state/builder-document.js';
import { shapeOf } from './state/builder-edit.js';
import { ToggleRow } from './toggle-row.js';

const NONE = '__none__';
const STATIC = '__static__';

/** The value that a new form starts with. */
function DefaultValue({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { t } = useSdI18n();
  const { type, defaultValue, options, multiple } = shapeOf(item);
  const { set } = useItemEditor(item.id);
  const label = tx('default-value');
  const text = typeof defaultValue === 'string' ? defaultValue : null;
  const kind = type === 'textfield' && sdTextSubtype(item as Parameters<typeof sdTextSubtype>[0]);
  switch (type) {
    case 'textfield':
    case 'textarea':
      // The schema holds no password.
      if (kind === 'password') return null;
      return (
        <Text
          rows={type === 'textarea' ? 2 : undefined}
          label={label}
          model={text}
          onChange={(next) => set('defaultValue', next, true)}
        />
      );
    case 'number':
      return (
        <Num
          label={label}
          precision={
            sdNumberPrecision(item as Parameters<typeof sdNumberPrecision>[0]) ??
            SD_FORM_GENERIC_DEFAULT_PRECISION
          }
          model={defaultValue}
          onChange={(next) => set('defaultValue', next, true)}
        />
      );
    case 'checkbox':
      return (
        <Pick
          label={label}
          items={[
            { value: NONE, display: tx('default-none') },
            { value: 'true', display: t('core.form.checkbox.checked') },
            { value: 'false', display: t('core.form.checkbox.unchecked') },
          ]}
          model={typeof defaultValue === 'boolean' ? String(defaultValue) : NONE}
          onPick={(next) => set('defaultValue', next === NONE || !next ? null : next === 'true')}
        />
      );
    case 'select':
    case 'radio': {
      // The values of a catalog are not known here.
      if (options?.source === 'catalog') return null;
      const many = type === 'select' && !!multiple;
      return (
        <SdSelect
          key={String(many)}
          size="sm"
          clearable
          multiple={many}
          label={label}
          items={(options?.items ?? []).map(({ value, label: name }) => ({ value, display: name || value }))}
          valueField="value"
          displayField="display"
          model={(defaultValue as string | string[] | undefined) ?? null}
          onModelChange={(next) => set('defaultValue', Array.isArray(next) && !next.length ? null : next)}
        />
      );
    }
    default:
      return null;
  }
}

function Options({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { service } = useFormGeneric();
  const { options, key } = shapeOf(item);
  const { setOptions, setCatalog, setCatalogPart } = useItemEditor(item.id);
  const used = options?.source === 'catalog' ? options : undefined;
  const catalog = service.catalog(used?.catalog);
  const sources: Choice[] = [
    { value: STATIC, display: tx('options.static') },
    ...service.catalogs.map(({ id, label }) => ({ value: id, display: label || id })),
  ];
  // A schema from elsewhere can name a catalog that is not registered here.
  if (used && !catalog) sources.push({ value: used.catalog, display: used.catalog });
  return (
    <Section title={tx('options')}>
      {sources.length > 1 && (
        <Pick
          label={tx('options.source')}
          items={sources}
          model={used?.catalog ?? STATIC}
          onPick={(source) => {
            if (source && source !== (used?.catalog ?? STATIC)) setCatalog(source === STATIC ? null : source);
          }}
        />
      )}
      {used ? (
        <>
          {!catalog && (
            <Help icon={<GlyphTriangleAlert />}>{tx('catalog.missing', { catalog: used.catalog })}</Help>
          )}
          <Params
            label={tx('catalog.params')}
            definitions={catalog?.params}
            params={used.params}
            onChange={(params) => setCatalogPart('params', params)}
          />
          <Fill
            label={tx('catalog.fill')}
            properties={catalog?.fields}
            own={key}
            fill={used.fill}
            onChange={(fill) => setCatalogPart('fill', fill)}
          />
        </>
      ) : (
        <OptionsEditor
          options={options?.source === 'static' ? (options.items ?? []) : []}
          onChange={(items, part) => setOptions({ source: 'static', items }, part)}
        />
      )}
    </Section>
  );
}

function Upload({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { accept, source, params } = shapeOf(item);
  const { set } = useItemEditor(item.id);
  return (
    <>
      <Pick
        label={tx('type')}
        items={(['file', 'image'] as const).map((value) => ({ value, display: tx(value) }))}
        model={(accept as 'file') || 'file'}
        onPick={(next) => set('accept', next)}
      />
      {accept === 'image' && (
        <Pick
          label={tx('source-mobile')}
          items={[
            { value: 'ALL', display: tx('upload-source.all') },
            { value: 'PHOTO_LIBRARY', display: tx('upload-source.photo-library') },
            { value: 'CAPTURE', display: tx('upload-source.capture') },
          ]}
          model={source || 'ALL'}
          onPick={(next) => set('source', next)}
        />
      )}
      <Params
        label={tx('assign-parameter')}
        title={tx('assign-parameter-value')}
        params={params}
        onChange={(next) => set('params', next.length ? next : null)}
      />
    </>
  );
}

/** Content of the application: which one, its variables and the parameters of its query. */
function Html({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { service } = useFormGeneric();
  const { definition: used, variables, query } = shapeOf(item);
  const { set, setDefinition, setHtmlVariable } = useItemEditor(item.id);
  const [definitions, setDefinitions] = useState<readonly SdFormGenericHtmlDefinition[]>([]);
  useEffect(() => {
    let current = true;
    void service.htmlDefinitions().then((list) => {
      if (current) setDefinitions(list);
    });
    return () => {
      current = false;
    };
  }, [service]);

  const choices = definitions.map(({ id, label }) => ({ value: id, display: label || id }));
  // One that is missing here still shows, so it can be cleared.
  if (used && !choices.some(({ value }) => value === used)) choices.push({ value: used, display: used });
  const definition = definitions.find(({ id }) => id === used);
  const params = definition?.type === 'query' ? definition.params : undefined;
  return (
    <>
      {!!choices.length && (
        <SdSelect
          size="sm"
          clearable
          label={tx('template-data')}
          items={choices}
          valueField="value"
          displayField="display"
          model={used ?? null}
          onModelChange={(next) => setDefinition((next as string | null) || null)}
        />
      )}
      {definition?.variables?.map(({ key, label, value }) => (
        <Text
          key={key}
          label={label || key}
          model={variables?.[key] ?? value}
          onChange={(text) => setHtmlVariable(key, text)}
        />
      ))}
      {!!params?.length && (
        <Params
          label={tx('query-condition')}
          definitions={params}
          params={query}
          onChange={(next) => set('query', next.length ? next : null)}
        />
      )}
    </>
  );
}

/** Where the value of a field comes from and goes to. */
export function Data({ item }: { item: BuilderItem }) {
  const { tx } = useBuilderText();
  const { type, multiple, hyperlink } = shapeOf(item);
  const { set, setMultiple } = useItemEditor(item.id);
  const choice = type === 'select' || type === 'radio';
  return (
    <>
      <Templates item={item} />
      <DefaultValue item={item} />
      {type === 'select' && <ToggleRow label={tx('multiple')} model={!!multiple} onChange={setMultiple} />}
      {choice && <Options item={item} />}
      {type === 'upload' && <Upload item={item} />}
      {type === 'html' && <Html item={item} />}
      {choice && (
        <>
          <Text label={tx('hyperlink')} model={hyperlink} onChange={(next) => set('hyperlink', next, true)} />
          <Help>{tx('hyperlink-hint')}</Help>
        </>
      )}
      <KeyEditor item={item} />
    </>
  );
}
