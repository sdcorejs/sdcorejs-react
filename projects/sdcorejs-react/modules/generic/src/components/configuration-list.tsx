// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/components/configuration-list), MIT.
import { useRef, useState } from 'react';
import { SdButton } from '../../../../components/button/index.js';
import { GlyphArrowDown, GlyphArrowUp, GlyphGripVertical } from '../../../../components/icon/src/lucide.js';
import { SdSection } from '../../../../components/section/index.js';
import { useReorder } from '../../../../components/table/src/use-reorder.js';
import { useSdI18n } from '../../../../core/index.js';
import { SdTooltip } from '../../../../directives/index.js';
import { SdCheckbox } from '../../../../forms/checkbox/index.js';
import { SdInput } from '../../../../forms/input/index.js';
import { SdInputNumber } from '../../../../forms/input-number/index.js';
import { sdGenericListColumns, sdGenericPageSize, sdGenericPropertyMap } from '../core/index.js';
import type { SdGenericListColumn, SdGenericListSection, SdGenericProperty } from '../models/index.js';
import type { GenericConfigurationTabProps } from './configuration-general.js';
import { PropertyIdentity } from './property-identity.js';

/** The columns of the table in another order. Columns without a property stay where they are, among the others. */
export function reorderColumns(
  columns: readonly SdGenericListColumn[],
  order: readonly string[],
): SdGenericListColumn[] {
  const moved = new Set(order);
  const byKey = new Map(columns.map((column) => [column.key, column]));
  let next = 0;
  return columns.map((column) => (moved.has(column.key) ? byKey.get(order[next++]!)! : column));
}

/** The tab "List": the columns with their order, the size of a page and the export. */
export function ConfigurationList({ schema, onSchemaChange }: GenericConfigurationTabProps) {
  const { t } = useSdI18n();
  const list = useRef<HTMLDivElement>(null);
  const [dragged, setDragged] = useState<readonly string[]>();
  const [moved, setMoved] = useState('');
  const [sizeCleared, setSizeCleared] = useState(false);
  const properties = sdGenericPropertyMap(schema);
  const columns = sdGenericListColumns(schema);
  const listed = columns.filter(({ key }) => properties.has(key));
  const stored = listed.map(({ key }) => key);
  /** The order on the screen: the one of a drag, as long as a row is held. */
  const keys = dragged ?? stored;
  const unlisted = schema.general.properties.filter(
    ({ key }) => !columns.some((column) => column.key === key),
  );
  const labelOf = (key: string) => properties.get(key)?.label || key;

  const setList = (change: Partial<SdGenericListSection>) =>
    onSchemaChange({ ...schema, list: { ...schema.list, ...change } });
  const setColumn = (key: string, change: Partial<SdGenericListColumn>) =>
    setList({
      columns: columns.map((column) => (column.key === key ? { ...column, ...change } : column)),
    });
  /** The checkbox of the name. A new column goes to the end. */
  const toggle = (key: string, shown: boolean) =>
    setList({ columns: shown ? [...columns, { key }] : columns.filter((column) => column.key !== key) });
  const place = (key: string, order: readonly string[]) => {
    if (order.every((item, index) => item === stored[index])) return;
    setList({ columns: reorderColumns(columns, order) });
    setMoved(
      t('core.module.generic.configuration.moved', {
        label: labelOf(key),
        position: order.indexOf(key) + 1,
      }),
    );
  };
  const step = (key: string, by: -1 | 1) => {
    const from = keys.indexOf(key);
    const order = keys.filter((item) => item !== key);
    order.splice(from + by, 0, key);
    place(key, order);
  };
  const reorder = useReorder({
    list,
    keys,
    label: labelOf,
    order: (next) => {
      setMoved('');
      setDragged(next);
    },
    onDrop: (key, _before, after) => {
      setDragged(undefined);
      place(key, after);
    },
    onCancel: () => setDragged(undefined),
  });
  const shown = dragged
    ? [...listed].sort((a, b) => dragged.indexOf(a.key) - dragged.indexOf(b.key))
    : listed;

  const nameOf = (property: SdGenericProperty, on: boolean) => (
    <PropertyIdentity property={property}>
      <SdCheckbox
        label={labelOf(property.key)}
        model={on}
        onModelChange={(next) => toggle(property.key, !!next)}
      />
    </PropertyIdentity>
  );
  return (
    <div className="sd-generic-config">
      <SdSection title={t('core.module.generic.configuration.section.display')}>
        <div className="sd-generic-config__fields sd-generic-config__fields--top">
          <SdInput
            size="sm"
            hideInlineError
            label={t('core.module.generic.field.title')}
            model={schema.list?.title}
            onModelChange={(text) => setList({ title: text || undefined })}
          />
          <SdInputNumber
            size="sm"
            hideInlineError
            type="positive"
            precision={0}
            label={t('core.module.generic.field.page-size')}
            // An empty field while the user types another number. The size stays as it is meanwhile.
            model={sizeCleared ? null : sdGenericPageSize(schema)}
            onModelChange={(size) => {
              setSizeCleared(!size);
              if (size) setList({ pageSize: size });
            }}
            onSdBlur={() => setSizeCleared(false)}
          />
          <SdCheckbox
            label={t('core.module.generic.field.export')}
            model={!!schema.list?.export}
            onModelChange={(on) => setList({ export: !!on })}
          />
        </div>
      </SdSection>
      <SdSection
        title={t('core.module.generic.configuration.section.columns')}
        subTitle={t('core.module.generic.configuration.columns-hint')}
      >
        <div ref={list} className="sd-generic-config__rows" data-grid="columns">
          {shown.map((column) => {
            const { key } = column;
            const label = labelOf(key);
            const index = keys.indexOf(key);
            return (
              <div
                key={key}
                className="sd-generic-config__row"
                role="group"
                aria-label={label}
                data-reorder={key}
                data-held={reorder.held === key || undefined}
                data-autoid={'generic-column-' + key}
              >
                <div className="sd-generic-config__order">
                  {/* A held row has no tooltip: Escape would close it in place of putting the row back. */}
                  <SdTooltip
                    content={reorder.held ? undefined : t('core.module.generic.action.drag', { label })}
                  >
                    <button
                      type="button"
                      className="sd-generic-config__grip"
                      aria-label={t('core.module.generic.action.drag', { label })}
                      {...reorder.handle(key)}
                    >
                      <GlyphGripVertical />
                    </button>
                  </SdTooltip>
                  <SdButton
                    type="text"
                    prefixIcon={<GlyphArrowUp />}
                    tooltip={t('core.module.generic.action.move-up', { label })}
                    disabled={index === 0}
                    onClick={() => step(key, -1)}
                  />
                  <SdButton
                    type="text"
                    prefixIcon={<GlyphArrowDown />}
                    tooltip={t('core.module.generic.action.move-down', { label })}
                    disabled={index === keys.length - 1}
                    onClick={() => step(key, 1)}
                  />
                </div>
                {nameOf(properties.get(key)!, true)}
                <div className="sd-generic-config__flags">
                  <SdTooltip content={t('core.module.generic.field.visible-hint')}>
                    <SdCheckbox
                      label={t('core.module.generic.field.visible')}
                      model={column.visible !== false}
                      onModelChange={(on) => setColumn(key, { visible: on ? undefined : false })}
                    />
                  </SdTooltip>
                  <SdCheckbox
                    label={t('core.module.generic.field.sortable')}
                    model={column.sortable !== false}
                    onModelChange={(on) => setColumn(key, { sortable: on ? undefined : false })}
                  />
                  <SdCheckbox
                    label={t('core.module.generic.field.filterable')}
                    model={column.filterable !== false}
                    onModelChange={(on) => setColumn(key, { filterable: on ? undefined : false })}
                  />
                </div>
                <SdInputNumber
                  size="sm"
                  hideInlineError
                  type="positive"
                  precision={0}
                  label={t('core.module.generic.field.width')}
                  model={column.width ?? null}
                  onModelChange={(width) => setColumn(key, { width: width || undefined })}
                />
              </div>
            );
          })}
          {unlisted.map((property) => (
            <div
              key={property.key}
              className="sd-generic-config__row"
              role="group"
              aria-label={labelOf(property.key)}
              data-autoid={'generic-column-' + property.key}
            >
              <span className="sd-generic-config__order" />
              {nameOf(property, false)}
            </div>
          ))}
        </div>
        <span role="status" className="sd-generic-config__live">
          {moved || reorder.message}
        </span>
      </SdSection>
    </div>
  );
}
