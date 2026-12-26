// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/configurations), MIT.
import { createContext, useContext, useMemo } from 'react';
import type { Operator } from '@sdcorejs/utils/models';
import type { SdTableOptionFilter } from './filter/filter.types.js';
import { loadingSettings } from './table-loading.js';
import type {
  SdTableColumn,
  SdTableColumnNormal,
  SdTableOption,
  SdTableOptionLoading,
  SdTableOptionPaginate,
} from './table.types.js';

/** Defaults for every table below the provider. What a table sets itself wins, field by field. */
export interface ISdTableConfiguration {
  /**
   * Names a configuration that a table picks with `option.configurationKey`, for modules with another backend. It is
   * merged over the one without a key, which every table uses.
   */
  key?: string;
  paginate?: Pick<SdTableOptionPaginate, 'pageSize' | 'pages' | 'showFirstLastButtons'>;
  filter?: Pick<
    SdTableOptionFilter,
    'hideInlineFilter' | 'applyOn' | 'mode' | 'modeSelectable' | 'queryBar'
  > & {
    /** For columns with `filter.operator.enable`, by column type. */
    operator?: {
      /** An empty list takes the choice away from that type. */
      list?: Partial<Record<SdTableColumnNormal['type'], Operator[]>>;
      default?: Partial<Record<SdTableColumnNormal['type'], Operator>>;
    };
  };
  /** What shows while a table reads. */
  loading?: SdTableOptionLoading;
  mobile?: {
    /** Phones show cards made from the columns, for tables without `mobile.template`. Defaults to false. */
    autoTemplate?: boolean;
  };
  /** Addresses of pictures above the message of a table without rows. */
  images?: {
    /** A required field is empty. */
    filterRequired?: string;
    dataEmpty?: string;
    /** Nothing passes the filters. */
    filterEmpty?: string;
  };
}

/** One configuration, or several with a `key` each. */
export const SD_TABLE_CONFIGURATION = createContext<
  ISdTableConfiguration | readonly ISdTableConfiguration[] | null
>(null);

const isPlain = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
/** `own` over `base`, field by field. Lists are replaced as a whole. */
function over<V>(base: V | undefined, own: V | undefined): V | undefined {
  if (own === undefined) return base;
  if (!isPlain(base) || !isPlain(own)) return own;
  const result: Record<string, unknown> = { ...base };
  for (const [field, value] of Object.entries(own)) result[field] = over(result[field], value);
  return result as V;
}

/** The configuration of a table: the one without a key, with the one named `key` over it. */
export function tableConfiguration(
  source: ISdTableConfiguration | readonly ISdTableConfiguration[] | null | undefined,
  key?: string | null,
): ISdTableConfiguration {
  const all = [source ?? []].flat() as ISdTableConfiguration[];
  const byKey = new Map<string | undefined, ISdTableConfiguration>();
  for (const configuration of all) {
    if (byKey.has(configuration.key))
      throw new Error('[SdTable] Two table configurations have the key ' + String(configuration.key) + '.');
    byKey.set(configuration.key, configuration);
  }
  return over(byKey.get(undefined), byKey.get(key ?? undefined)) ?? {};
}

type Operators = NonNullable<NonNullable<ISdTableConfiguration['filter']>['operator']>;
function withOperators<T>(column: SdTableColumnNormal<T>, { list, default: preset }: Operators) {
  const own = column.filter?.operator;
  if (!own?.enable) return column;
  const offered = own.list?.length ? own.list : list?.[column.type];
  const preferred = own.default ?? preset?.[column.type];
  if (offered === own.list && preferred === own.default) return column;
  const operator = {
    enable: !offered || offered.length > 0,
    list: offered,
    default: preferred && offered && !offered.includes(preferred) ? own.default : preferred,
  };
  return { ...column, filter: { ...column.filter, operator } } as SdTableColumnNormal<T>;
}
/** The option with the configuration below it. */
export function configuredOption<T>(
  option: SdTableOption<T>,
  { paginate, filter = {} }: ISdTableConfiguration,
): SdTableOption<T> {
  const { operator, ...defaults } = filter;
  const next = { ...option };
  if (paginate) next.paginate = over<SdTableOptionPaginate>(paginate, option.paginate);
  if (Object.keys(defaults).length)
    next.filter = over<SdTableOptionFilter<T>>(defaults as SdTableOptionFilter<T>, option.filter);
  if (operator)
    next.columns = option.columns.map((column): SdTableColumn<T> =>
      column.type === 'children'
        ? { ...column, children: column.children.map((child) => withOperators(child, operator)) }
        : withOperators(column, operator),
    );
  return next;
}

/** The option of a table with the defaults of the application, and its pictures. */
export function useConfiguredOption<T>(option: SdTableOption<T>) {
  const source = useContext(SD_TABLE_CONFIGURATION);
  // The table reads again for another option. A configuration written inside a component is a new object on each render,
  // so only its content counts.
  const content = JSON.stringify(tableConfiguration(source, option.configurationKey));
  return useMemo(() => {
    const configuration = JSON.parse(content) as ISdTableConfiguration;
    const { paginate, filter, images, loading, mobile } = configuration;
    return {
      option: paginate || filter ? configuredOption(option, configuration) : option,
      images,
      loading: loadingSettings(option.loading, loading),
      autoTemplate: !!mobile?.autoTemplate,
    };
  }, [option, content]);
}
