// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/pages/list), MIT.
import { useEffect, useMemo, useRef, useState } from 'react';
import { SdButton } from '../../../../components/button/index.js';
import type { SdImportExcelRef } from '../../../../components/import-excel/index.js';
import { GlyphPlus, GlyphSettings, GlyphUpload } from '../../../../components/icon/src/lucide.js';
import { SdInform } from '../../../../components/inform/index.js';
import { SdTable, type SdTableRef } from '../../../../components/table/index.js';
import { useSdI18n } from '../../../../core/index.js';
import { useSdConfirm } from '../../../../services/confirm/index.js';
import { useSdNotify } from '../../../../services/notify/index.js';
import { SdPage } from '../../../layout/index.js';
import { GenericImportDialog } from '../components/generic-import.dialog.js';
import { sdGenericPrimaryKey, sdGenericRenderTitle } from '../core/index.js';
import type {
  SdGenericActionContext,
  SdGenericCustomAction,
  SdGenericDisplay,
  SdGenericRecord,
  SdGenericSchema,
} from '../models/index.js';
import { useGenericRuntime } from '../registry/generic.provider.js';
import type { GenericGo } from '../routes/use-generic-go.js';
import { useGenericSchema } from '../routes/use-generic-schema.js';
import type { SdGenericRoute } from '../routes/generic-route.js';
import type { SdGenericAccess } from '../services/index.js';
import { messageOf } from '../services/message-of.js';
import { GenericFormPage } from './generic-form.page.js';
import { GenericHeading } from './generic-heading.js';
import { genericTableOption, visibleActions } from './generic-list.table.js';

/** The table on the page. It comes and goes with the schema, and actions reload it later. */
function createTableLink() {
  let current: SdTableRef<SdGenericRecord> | null = null;
  return {
    attach(table: SdTableRef<SdGenericRecord> | null) {
      current = table;
    },
    reload: () => current?.reload(),
  };
}

export interface GenericListPageProps {
  route: SdGenericRoute;
  access: SdGenericAccess;
  go: GenericGo;
}

/**
 * The list of one entity, and above it the form of a record. The list stays mounted below a form, so its filters, order
 * and page survive.
 */
export function GenericListPage({ route, access, go }: GenericListPageProps) {
  const { module, entity, action, id } = route;
  const { scope, data } = useGenericRuntime();
  const { t } = useSdI18n();
  const notify = useSdNotify();
  const confirmation = useSdConfirm();
  const load = useGenericSchema(module, entity);
  const schema = load?.resolved?.schema ?? null;
  const configuration = scope.entity(module, entity);
  const [table] = useState(createTableLink);
  const heading = useRef<HTMLDivElement>(null);
  const importer = useRef<SdImportExcelRef>(null);

  const actions = useMemo(() => {
    const context = (own: SdGenericSchema, extra?: Partial<SdGenericActionContext>) => ({
      ...extra,
      schema: own,
      reload: table.reload,
    });
    return {
      context,
      async run(
        own: SdGenericSchema,
        custom: SdGenericCustomAction,
        extra?: Partial<SdGenericActionContext>,
      ) {
        try {
          await custom.run(context(own, extra));
        } catch (error) {
          notify.error(messageOf(error));
        }
      },
      async remove(own: SdGenericSchema, rows: SdGenericRecord[]) {
        const question =
          rows.length === 1
            ? t('core.module.generic.delete.confirm')
            : t('core.module.generic.delete.confirm-many', { count: rows.length });
        try {
          await confirmation.confirm(question, {
            title: t('core.module.generic.delete.title'),
            yesButtonColor: 'error',
          });
        } catch {
          return;
        }
        const failures: string[] = [];
        // One request at a time, so a backend never gets a burst of them.
        for (const row of rows) {
          try {
            await data.delete(own.module, own.entity, String(row[sdGenericPrimaryKey(own)]));
          } catch (error) {
            failures.push(messageOf(error));
          }
        }
        if (failures.length)
          notify.error(
            failures.length === 1 ? (
              failures[0]
            ) : (
              <ul className="sd-generic__failures">
                {failures.map((failure, index) => (
                  <li key={index}>{failure}</li>
                ))}
              </ul>
            ),
          );
        else notify.success(t('core.module.generic.delete.success'));
        table.reload();
      },
    };
  }, [table, notify, confirmation, data, t]);
  const option = useMemo(
    () =>
      schema &&
      genericTableOption({
        schema,
        configuration,
        data,
        access,
        t,
        reload: table.reload,
        open: go.form,
        remove: (rows) => void actions.remove(schema, rows),
        run: (custom, extra) => void actions.run(schema, custom, extra),
      }),
    [schema, configuration, data, access, t, table, go, actions],
  );

  const formAction = action === 'create' || action === 'detail' || action === 'update' ? action : undefined;
  const display: SdGenericDisplay | undefined =
    schema && formAction
      ? (configuration?.display?.({ schema, action: formAction }) ??
        scope.adapter(module)?.display?.({ schema, action: formAction }) ??
        'page')
      : undefined;
  const formOpen = display !== undefined;
  const wasOpen = useRef(false);
  useEffect(() => {
    // The closed form had the focus. A drawer gives it back to the link that opened it, a page has none to give it to.
    if (
      wasOpen.current &&
      !formOpen &&
      [null, document.body].includes(document.activeElement as HTMLElement | null)
    )
      heading.current?.focus();
    wasOpen.current = formOpen;
  }, [formOpen]);

  const title = !schema
    ? entity
    : schema.list?.title
      ? sdGenericRenderTitle(schema.list.title)
      : t('core.module.generic.title.list', { label: schema.general.label });
  const canImport = access.allows('import');
  const canConfigure = access.can('configuration');
  return (
    <>
      <SdPage
        className="sd-generic-list"
        // A form on a page takes the place of the list.
        style={display === 'page' ? { display: 'none' } : undefined}
        headerLeft={<GenericHeading ref={heading}>{title}</GenericHeading>}
        headerRight={
          schema && (
            <>
              {visibleActions(configuration?.listActions, actions.context(schema), access).map((custom) => (
                <SdButton
                  key={custom.id}
                  autoId={'generic-' + custom.id}
                  title={custom.label}
                  prefixIcon={custom.icon}
                  onClick={() => void actions.run(schema, custom)}
                />
              ))}
              {canConfigure && (
                <SdButton
                  autoId="generic-configuration"
                  type="text"
                  prefixIcon={<GlyphSettings />}
                  title={t('core.module.generic.action.configuration')}
                  onClick={go.configuration}
                />
              )}
              {canImport && (
                <SdButton
                  autoId="generic-import"
                  prefixIcon={<GlyphUpload />}
                  title={t('core.module.generic.action.import')}
                  onClick={() => importer.current?.open()}
                />
              )}
              {access.allows('create') && (
                <SdButton
                  autoId="generic-create"
                  type="fill"
                  color="primary"
                  prefixIcon={<GlyphPlus />}
                  title={t('core.module.generic.action.create')}
                  onClick={() => go.form('create')}
                />
              )}
            </>
          )
        }
      >
        <div className="sd-generic__body" aria-busy={!load || undefined}>
          {load?.error && <SdInform error title={load.error} />}
          {/* Only for users who can repair the configuration. */}
          {load?.resolved?.invalid && canConfigure && (
            <SdInform
              warning
              autoId="generic-invalid-configuration"
              title={t('core.module.generic.configuration.invalid')}
              actionLabel={t('core.module.generic.configuration.open')}
              onAction={go.configuration}
            />
          )}
          {option && <SdTable ref={(instance) => table.attach(instance)} option={option} autoId="generic" />}
        </div>
      </SdPage>
      {schema && canImport && (
        <GenericImportDialog ref={importer} schema={schema} onImported={table.reload} />
      )}
      {schema && formAction && display && (
        <GenericFormPage
          key={formAction + ':' + (id ?? '')}
          schema={schema}
          action={formAction}
          id={id}
          display={display}
          access={access}
          go={go}
          onChanged={table.reload}
        />
      )}
    </>
  );
}
