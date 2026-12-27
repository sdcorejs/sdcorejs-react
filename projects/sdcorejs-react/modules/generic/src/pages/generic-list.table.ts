// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/pages/list/generic-list.page), MIT.
import type { SdTableAction, SdTableCommand, SdTableOption } from '../../../../components/table/index.js';
import type { SdI18n } from '../../../../core/index.js';
import {
  sdGenericPageSize,
  sdGenericPrimaryKey,
  sdGenericSearchFilters,
  sdGenericTableColumns,
} from '../core/index.js';
import type {
  SdGenericActionContext,
  SdGenericCustomAction,
  SdGenericEntityConfiguration,
  SdGenericFormAction,
  SdGenericRecord,
  SdGenericSchema,
} from '../models/index.js';
import type { SdGenericAccess, SdGenericDataService } from '../services/index.js';

export interface GenericTableParts {
  schema: SdGenericSchema;
  configuration: SdGenericEntityConfiguration | undefined;
  data: SdGenericDataService;
  access: SdGenericAccess;
  t: SdI18n['t'];
  reload: () => void;
  open: (action: SdGenericFormAction, id: string) => void;
  remove: (rows: SdGenericRecord[]) => void;
  run: (action: SdGenericCustomAction, context: Omit<SdGenericActionContext, 'schema' | 'reload'>) => void;
}

/** The actions of the application that the user may see. */
export const visibleActions = (
  actions: readonly SdGenericCustomAction[] | undefined,
  context: SdGenericActionContext,
  access: SdGenericAccess,
): SdGenericCustomAction[] =>
  (actions ?? []).filter(
    (action) => access.canCode(action.permission) && (action.visible?.(context) ?? true),
  );

/** The table of a schema: its columns and filters, the link to a record, and the actions on rows. */
export function genericTableOption(parts: GenericTableParts): SdTableOption<SdGenericRecord> {
  const { schema, configuration, data, access, t, reload, open, remove, run } = parts;
  const deps = data.columnDeps(schema);
  const primaryKey = sdGenericPrimaryKey(schema);
  const contextOf = (row?: SdGenericRecord, rows?: SdGenericRecord[]): SdGenericActionContext => ({
    schema,
    row,
    rows,
    reload,
  });
  // A row opens its record through a link on its first column. Edit is on the detail screen and delete above the table,
  // so commands for them would only repeat what is there.
  const target: SdGenericFormAction | undefined = access.allows('detail')
    ? 'detail'
    : access.allows('update')
      ? 'update'
      : undefined;
  const commands: SdTableCommand<SdGenericRecord>[] = (configuration?.rowCommands ?? [])
    .filter((action) => access.canCode(action.permission))
    .map((action) => ({
      icon: action.icon ?? 'more_horiz',
      title: action.label,
      hidden: (row) => !(action.visible?.(contextOf(row)) ?? true),
      click: (row) => run(action, { row }),
    }));
  const bulk: SdTableAction<SdGenericRecord>[] = [];
  if (access.allows('delete'))
    bulk.push({
      icon: 'delete',
      color: 'error',
      title: t('core.module.generic.action.delete'),
      click: remove,
    });
  for (const action of visibleActions(configuration?.bulkActions, contextOf(undefined, []), access))
    bulk.push({ icon: action.icon, title: action.label, click: (rows) => run(action, { rows }) });
  return {
    type: 'server',
    key: `sd-generic.${schema.module}.${schema.entity}`,
    rowKey: primaryKey,
    columns: sdGenericTableColumns(schema, deps, target && ((row) => open(target, String(row[primaryKey])))),
    // The backend declares no field to search by keyword.
    filter: { search: { hideTerm: true, filters: sdGenericSearchFilters(schema, deps) } },
    paginate: { pageSize: sdGenericPageSize(schema) },
    ...(schema.list?.export && !access.hides('export')
      ? { export: { visible: 'EXCEL' as const, fileName: `${schema.module}-${schema.entity}` } }
      : {}),
    ...(bulk.length ? { selector: { visible: true, actions: bulk } } : {}),
    commands,
    items: async (_filterRequest, pagingReq) => {
      const orders = pagingReq.orders?.length ? pagingReq.orders : (schema.list?.orders ?? []);
      const { items, total } = await data.query(schema.module, schema.entity, { ...pagingReq, orders });
      return { items, total };
    },
  };
}
