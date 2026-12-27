// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/models/generic-entity.model), MIT.
import type {
  SdGenericAdapter,
  SdGenericDisplay,
  SdGenericDisplayArgs,
  SdGenericRecord,
  SdGenericSearchReq,
} from './generic-adapter.model.js';
import type { SdGenericSchema } from './generic-schema.model.js';

/** Context handed to a custom action. */
export interface SdGenericActionContext {
  schema: SdGenericSchema;
  /** The row of a row command or the record of a detail action. */
  row?: SdGenericRecord;
  /** The selected rows of a bulk action. */
  rows?: SdGenericRecord[];
  /** Reloads the list (and the detail record when shown). */
  reload(): void;
}

/** A button of the application. Only code can declare one, a stored configuration cannot. */
export interface SdGenericCustomAction {
  id: string;
  label: string;
  /** Name of the icon, as in `SdButton`. */
  icon?: string;
  /** Permission code of the user, asked from `SdPermissionProvider`. */
  permission?: string;
  visible?(context: SdGenericActionContext): boolean;
  run(context: SdGenericActionContext): void | Promise<void>;
}

export interface SdGenericSaveContext {
  action: 'create' | 'update';
  /** Payload about to be sent to the adapter. */
  data: SdGenericRecord;
  schema: SdGenericSchema;
  /** Id of the updated record. */
  id?: string;
}

export interface SdGenericAfterSaveContext extends SdGenericSaveContext {
  /** Record returned by the adapter. */
  result: SdGenericRecord;
}

export interface SdGenericHooks {
  /** Returns the payload sent to the adapter. */
  beforeSave?(context: SdGenericSaveContext): SdGenericRecord | Promise<SdGenericRecord>;
  /** Runs once after a successful save. */
  afterSave?(context: SdGenericAfterSaveContext): void | Promise<void>;
}

/** Built-in actions that `hiddenDefaults` can hide. */
export type SdGenericDefaultAction = 'create' | 'import' | 'export' | 'detail' | 'update' | 'delete';

/** What the application changes about one entity in code, in `entities` of `SdGenericProvider`. */
export interface SdGenericEntityConfiguration {
  module: string;
  entity: string;
  /** Adjusts the schema returned by the adapter; the result is the default configuration of the entity. */
  schema?(base: SdGenericSchema): SdGenericSchema | Promise<SdGenericSchema>;
  /** Dedicated search API of this entity; wins over the adapter search. */
  search?(req: SdGenericSearchReq): Promise<SdGenericRecord[]>;
  /** Wins over the adapter `display`. */
  display?(args: SdGenericDisplayArgs): SdGenericDisplay;
  hooks?: SdGenericHooks;
  /** Header buttons of the list. */
  listActions?: SdGenericCustomAction[];
  /** Commands of each row. */
  rowCommands?: SdGenericCustomAction[];
  /** Actions on the selected rows. */
  bulkActions?: SdGenericCustomAction[];
  /** Buttons of the detail page or drawer. */
  detailActions?: SdGenericCustomAction[];
  hiddenDefaults?: SdGenericDefaultAction[];
}

/** The adapters and the permission switch, as `configuration` of `SdGenericProvider`. */
export interface SdGenericConfiguration {
  /** One adapter for each backend. */
  adapters: readonly SdGenericAdapter[];
  /** `false` turns every permission check off (development). Defaults to `true`. */
  permission?: boolean;
}
