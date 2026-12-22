// Adapted from SDCoreJS Angular v19 at 085d4788d (services/config.service.ts and
// services/table-filter/table-filter.service.ts), MIT.
import { useMemo, useState, useSyncExternalStore } from 'react';
import { useOptionalSdServices } from '../../../services/provider.js';
import { SdStorageService, type SdStorage } from '../../../services/storage/index.js';
import type { SdTableOption } from './table.types.js';
import type { TableFilterState } from './filter/filter-fields.js';
import type { ConfiguredTable, TableFilterConfiguration } from './table-layout.js';

interface Place {
  key: object;
  type: 'local' | 'session';
}
/** Stored filter values. Operators always start from their default, as in Angular. */
interface StoredFilterValue {
  search?: { term?: unknown; filters?: Record<string, unknown> };
  columnFilter?: Record<string, unknown>;
}

function withEntry<T, R>(storage: SdStorageService, { key, type }: Place, run: (entry: SdStorage<T>) => R) {
  try {
    const entry = storage.create<T>(key, { type });
    try {
      return run(entry);
    } finally {
      entry.destroy();
    }
  } catch {
    // Storage can be blocked or full. The table keeps working with what it holds in memory.
    return undefined;
  }
}

/** Without `key` the setup belongs to this table in this browser session. */
function setupPlace<T>(option: SdTableOption<T>, autoId: string): Place | undefined {
  if (option.key) return { key: { prefix: 'TABLE_CONFIG', key: option.key }, type: 'local' };
  if (!option.config?.visible && !option.config?.resizable) return undefined;
  const columns = option.columns.map((column) => [
    column.field,
    column.type,
    column.type === 'children' ? column.children.map((child) => child.field) : [],
  ]);
  return { key: { prefix: 'TABLE_CONFIG', table: autoId, columns }, type: 'session' };
}
const filterPlace = <T>(option: SdTableOption<T>): Place | undefined =>
  option.filter?.key && !option.filter.disabled
    ? { key: { prefix: 'SD-TABLE-FILTER-CONFIGURATION', key: option.filter.key }, type: 'local' }
    : undefined;
const valuePlace = <T>(option: SdTableOption<T>): Place | undefined =>
  option.filter?.key && option.filter.cacheable && !option.filter.disabled
    ? { key: { prefix: 'SD-TABLE-FILTER-VALUE', key: option.filter.key }, type: 'local' }
    : undefined;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

/** A stored setup can be edited by hand. Entries that name no column are left out. */
function readSetup(value: unknown): ConfiguredTable | undefined {
  if (!isRecord(value) || !Array.isArray(value.columns)) return undefined;
  const columns = value.columns.filter(
    (column: unknown) =>
      isRecord(column) && isRecord(column.origin) && typeof column.origin.field === 'string',
  ) as NonNullable<ConfiguredTable['columns']>;
  return { columns, childWidths: isRecord(value.childWidths) ? (value.childWidths as never) : undefined };
}
function readFilter(value: unknown): TableFilterConfiguration {
  const stored = isRecord(value) ? value : {};
  const visible = isRecord(stored.visible) ? stored.visible : {};
  return {
    visible: Object.fromEntries(
      Object.entries(visible).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean'),
    ),
    ...(stored.mode === 'search-bar' || stored.mode === 'query-bar' ? { mode: stored.mode } : {}),
  };
}

function load<T>(option: SdTableOption<T>, autoId: string, storage: SdStorageService, ready: boolean) {
  const get = (place?: Place) =>
    ready && place ? withEntry<unknown, unknown>(storage, place, (entry) => entry.get()) : undefined;
  return {
    option,
    storage,
    ready,
    setup: readSetup(get(setupPlace(option, autoId))),
    filter: readFilter(get(filterPlace(option))),
  };
}

const never = () => () => {};
/** False on the server and in the first render that takes over server markup, where the browser state is unknown. */
export const useBrowserReady = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

/** The setup of the user: kept in state, and in browser storage when there is a place for it. */
export function useTableStore<T>(option: SdTableOption<T>, autoId: string, ready: boolean) {
  const services = useOptionalSdServices();
  const storage = useMemo(() => services?.storage ?? new SdStorageService(), [services]);
  const [state, setState] = useState(() => load(option, autoId, storage, ready));
  let current = state;
  if (state.option !== option || state.storage !== storage || state.ready !== ready) {
    current = load(option, autoId, storage, ready);
    setState(current);
  }
  function put(place: Place | undefined, value: unknown) {
    if (!place) return;
    withEntry<unknown, void>(storage, place, (entry) =>
      value === undefined ? entry.remove() : entry.setSilent(value),
    );
  }
  return {
    setup: current.setup,
    filter: current.filter,
    /** Undefined goes back to the option. */
    saveSetup(setup: ConfiguredTable | undefined) {
      setState((before) => ({ ...before, setup }));
      put(setupPlace(option, autoId), setup);
    },
    /** Fields that follow the option are left out, so a later default still reaches them. */
    saveFilter({ visible, mode }: TableFilterConfiguration) {
      const own = new Map(
        (option.filter?.search?.filters ?? []).map((item) => [item.field, !item.invisible]),
      );
      const filter: TableFilterConfiguration = {
        visible: Object.fromEntries(
          Object.entries(visible).filter(([field, shown]) => own.has(field) && shown !== own.get(field)),
        ),
        ...(mode ? { mode } : {}),
      };
      setState((before) => ({ ...before, filter }));
      put(filterPlace(option), filter);
      return filter;
    },
    /** Stored filter values on top of the defaults. A stored empty value was cleared by the user and stays empty. */
    readValues(defaults: TableFilterState): TableFilterState {
      const place = ready ? valuePlace(option) : undefined;
      const stored = place && withEntry<StoredFilterValue, unknown>(storage, place, (entry) => entry.get());
      if (!isRecord(stored)) return defaults;
      const merge = (base: Record<string, unknown>, own: unknown, fields: readonly string[]) => {
        const next = { ...base };
        if (isRecord(own)) for (const field of fields) if (own[field] !== undefined) next[field] = own[field];
        return next;
      };
      const search = isRecord(stored.search) ? stored.search : {};
      return {
        search: {
          term: typeof search.term === 'string' ? search.term : defaults.search.term,
          filters: merge(
            defaults.search.filters,
            search.filters,
            (option.filter?.search?.filters ?? []).map((item) => item.field),
          ),
        },
        columnFilter: merge(
          defaults.columnFilter,
          stored.columnFilter,
          option.columns.flatMap((column) =>
            column.type === 'children' ? column.children.map((child) => child.field) : [column.field],
          ),
        ),
        columnOperator: defaults.columnOperator,
      };
    },
    cachesValues: !!valuePlace(option),
    saveValues({ search, columnFilter }: TableFilterState) {
      put(valuePlace(option), { search, columnFilter } satisfies StoredFilterValue);
    },
  };
}
export type TableStore = ReturnType<typeof useTableStore>;
