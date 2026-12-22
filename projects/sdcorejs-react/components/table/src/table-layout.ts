// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/services/config.service.ts,
// config-custom.util.ts, column-leaf.util.ts, column-width.util.ts and components/config/config-width.util.ts), MIT.
import type { SdTableOptionFilter } from './filter/filter.types.js';
import type { SdTableColumn, SdTableColumnNormal } from './table.types.js';

const flat = new WeakMap<object, unknown>();

/** Columns with a value: a group is replaced by its children. The result is the same for the same list. */
export function leafColumns<T>(columns: readonly SdTableColumn<T>[]): SdTableColumnNormal<T>[] {
  const known = flat.get(columns);
  if (known) return known as SdTableColumnNormal<T>[];
  const leaves = columns.flatMap((column) => (column.type === 'children' ? column.children : [column]));
  flat.set(columns, leaves);
  return leaves;
}

export const columnLabel = <T>({ title }: Pick<SdTableColumn<T>, 'title'>) =>
  typeof title === 'string' ? title : title.title;

/** What the user can change on one column. `origin` is the option when the setup was stored. */
export interface ConfiguredColumn {
  origin: {
    field: string;
    title: string;
    width?: string;
    invisible?: boolean;
    fixed?: boolean;
    truncate?: boolean;
  };
  title?: string;
  width?: string;
  invisible?: boolean;
  fixed?: boolean;
  truncate?: boolean;
}
/** The stored setup, in the format of Angular. */
export interface ConfiguredTable {
  columns?: ConfiguredColumn[];
  /** Widths of columns inside a group. Angular does not keep these. */
  childWidths?: Record<string, string>;
}
/** The filter choices of the user. `visible` holds the fields that differ from the option. */
export interface TableFilterConfiguration {
  visible: Record<string, boolean>;
  mode?: SdTableOptionFilter['mode'];
}

/** The setup before anyone changes it: every column that is not `hidden`, in the order of the option. */
export const defaultConfiguredTable = <T>(columns: readonly SdTableColumn<T>[]): ConfiguredTable => ({
  columns: columns
    .filter((column) => !column.hidden)
    .map((column) => {
      const setup = {
        title: columnLabel(column),
        width: column.type === 'children' ? undefined : column.width,
        invisible: column.invisible,
        fixed: column.fixed,
        truncate: column.type === 'children' ? undefined : column.cell?.truncate?.enable,
      };
      return { origin: { field: column.field, ...setup }, ...setup };
    }),
});

/**
 * The setup as a list for the columns of the option today. A value the user did not change follows the option, so a
 * title keeps following the language. Columns that left the option are gone, and new ones go last.
 */
export function configuredColumns<T>(
  columns: readonly SdTableColumn<T>[],
  setup?: ConfiguredTable,
): ConfiguredColumn[] {
  const defaults = defaultConfiguredTable(columns).columns ?? [];
  if (!setup) return defaults;
  const own = new Map(defaults.map((column) => [column.origin.field, column]));
  const known = new Set<string>();
  const stored = (setup.columns ?? []).flatMap((column): ConfiguredColumn[] => {
    const { origin } = column;
    const current = own.get(origin.field);
    if (!current || known.has(origin.field)) return [];
    known.add(origin.field);
    return [
      {
        origin: current.origin,
        title: column.title && column.title !== origin.title ? column.title : current.title,
        width: column.width && column.width !== origin.width ? column.width : current.width,
        invisible: !!column.invisible === !!origin.invisible ? current.invisible : column.invisible,
        fixed: !!column.fixed === !!origin.fixed ? current.fixed : column.fixed,
        truncate:
          !!(column.truncate ?? origin.truncate) === !!origin.truncate ? current.truncate : column.truncate,
      },
    ];
  });
  return [...stored, ...defaults.filter((column) => !known.has(column.origin.field))];
}

/** Empty values fall back to `origin`. */
const effective = ({ origin, ...column }: ConfiguredColumn) => [
  origin.field,
  column.title || origin.title,
  column.width || origin.width,
  !!column.invisible,
  !!column.fixed,
  !!(column.truncate ?? origin.truncate),
];

/** Both setups build the same table. A value set back to its original counts as unchanged. */
export function sameColumnSetup(left?: ConfiguredTable, right?: ConfiguredTable): boolean {
  const a = left?.columns ?? [];
  const b = right?.columns ?? [];
  return (
    a.length === b.length &&
    a.every((column, index) => {
      const other = effective(b[index]!);
      return effective(column).every((value, part) => value === other[part]);
    })
  );
}

/**
 * The table uses a setup of its own: order, visibility, title, width, fixed or shortened columns, shown filter fields or
 * the filter form. Columns added to or removed from the option since then do not count, and neither does a title
 * changed in code.
 */
export function hasCustomSetup<T>(
  option: { columns: readonly SdTableColumn<T>[]; filter?: SdTableOptionFilter<T> },
  setup: ConfiguredTable | undefined,
  { mode, visible }: TableFilterConfiguration,
): boolean {
  if (setup) {
    const stored = new Set((setup.columns ?? []).map((column) => column.origin.field));
    const columns = configuredColumns(option.columns, setup).filter(({ origin }) => stored.has(origin.field));
    const order = option.columns.flatMap(({ field, hidden }) =>
      !hidden && stored.has(field) ? [field] : [],
    );
    const changed = (column: ConfiguredColumn) => {
      const origin = effective({ ...column.origin, origin: column.origin });
      return effective(column).some((value, part) => value !== origin[part]);
    };
    if (columns.some((column, index) => column.origin.field !== order[index] || changed(column))) return true;
    const widths = setup.childWidths ?? {};
    if (
      option.columns.some(
        (column) =>
          column.type === 'children' &&
          column.children.some(({ field, width }) => widths[field] && widths[field] !== width),
      )
    )
      return true;
  }
  const filter = option.filter;
  if (filter?.disabled) return false;
  if (mode && filter?.modeSelectable !== false && mode !== (filter?.mode ?? 'search-bar')) return true;
  return (filter?.search?.filters ?? []).some(
    (item) => !item.required && !item.hidden && (visible[item.field] ?? !item.invisible) !== !item.invisible,
  );
}

export interface TableLayout<T> {
  /** Columns and groups on screen, in order, with the setup of the user. */
  headers: SdTableColumn<T>[];
  /** Columns with a value on screen, in order. */
  shown: SdTableColumnNormal<T>[];
  /** Some headers share a parent, so the header has two rows. */
  grouped: boolean;
}

function configured<T>(column: SdTableColumn<T>, setup: ConfiguredColumn): SdTableColumn<T> {
  const title = setup.title || setup.origin.title || columnLabel(column);
  const shared = {
    title: typeof column.title === 'string' ? title : { ...column.title, title },
    fixed: !!setup.fixed,
  };
  if (column.type === 'children') return { ...column, ...shared };
  const truncate = {
    ...column.cell?.truncate,
    enable: !!(setup.truncate ?? setup.origin.truncate),
  };
  return {
    ...column,
    ...shared,
    width: setup.width || setup.origin.width,
    cell: { ...column.cell, truncate },
  };
}

/** The columns to draw. Without a setup these are the columns of the option. */
export function tableLayout<T>(
  columns: readonly SdTableColumn<T>[],
  setup?: ConfiguredTable,
): TableLayout<T> {
  const widths = setup?.childWidths;
  const ordered = setup
    ? configuredColumns(columns, setup).flatMap((entry) => {
        const column = columns.find((item) => item.field === entry.origin.field);
        return column && !entry.invisible ? [configured(column, entry)] : [];
      })
    : columns.filter((column) => !column.hidden && !column.invisible);
  const headers = ordered.flatMap((column): SdTableColumn<T>[] => {
    if (column.type !== 'children') return [column];
    const children = column.children
      .filter((child) => !child.hidden && !child.invisible)
      .map((child) => ({
        ...child,
        fixed: column.fixed || child.fixed,
        width: widths?.[child.field] ?? child.width,
      }));
    return children.length ? [{ ...column, children }] : [];
  });
  return {
    headers,
    shown: leafColumns(headers),
    grouped: headers.some((column) => column.type === 'children'),
  };
}

/** Every column that has a width. */
export const columnWidths = <T>(columns: readonly SdTableColumnNormal<T>[]): Record<string, string> =>
  Object.fromEntries(columns.flatMap(({ field, width }) => (width ? [[field, width]] : [])));

/** Store the width of one column. */
export function withColumnWidth<T>(
  columns: readonly SdTableColumn<T>[],
  setup: ConfiguredTable | undefined,
  field: string,
  width: string,
): ConfiguredTable {
  const list = configuredColumns(columns, setup);
  const childWidths = setup?.childWidths;
  if (!columns.some((column) => column.field === field && column.type !== 'children'))
    return { columns: list, childWidths: { ...childWidths, [field]: width } };
  return {
    columns: list.map((column) => (column.origin.field === field ? { ...column, width } : column)),
    childWidths,
  };
}

// ---------------------------------------------------------------------------
// Widths
// ---------------------------------------------------------------------------

const pxWidth = /^\s*(\d+(?:\.\d+)?)\s*(?:px)?\s*$/i;
// What a number field may hold: sign, decimals, exponent, and px.
const numberText = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?\s*(?:px)?$/i;
const otherUnit =
  /^(?:\d+\.?\d*|\.\d+)(?:%|r?em|ch|ex|v[wh]|vmin|vmax|pt|pc|cm|mm|in)$|^(?:calc|min|max|clamp)\(.+\)$/i;

/** The px value of a width. Undefined when it is empty or uses another unit. */
export function widthPx(value: string | null | undefined): number | undefined {
  const match = pxWidth.exec(value ?? '');
  return match ? Number(match[1]) : undefined;
}

/** A positive number becomes px. Other units stay. Zero, a negative number and other text mean no width. */
export function widthFromInput(value: unknown): string | undefined {
  const text = String(value ?? '').trim();
  if (!text) return undefined;
  if (!numberText.test(text)) return otherUnit.test(text) ? text : undefined;
  const px = Number(text.replace(/px$/i, '').trim());
  return Number.isFinite(px) && px > 0 ? `${px}px` : undefined;
}

/** Round a px width and keep it inside px limits. Limits in another unit cannot be compared. */
export function clampWidth(width: string | undefined, min?: string, max?: string): string | undefined {
  const px = widthPx(width);
  if (px === undefined) return width;
  const low = widthPx(min);
  const high = widthPx(max);
  let value = Math.round(px);
  if (low !== undefined) value = Math.max(value, low);
  if (high !== undefined) value = Math.min(value, high);
  return `${value}px`;
}
