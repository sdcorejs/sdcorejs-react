// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/services/mobile/mobile-view.util.ts), MIT.
import type { SdBadgeData } from '../../badge/index.js';
import { leafColumns } from './table-layout.js';
import type {
  SdTableColumn,
  SdTableColumnNormal,
  SdTableMobileCardData,
  SdTableMobileText,
  SdTableOption,
} from './table.types.js';

type Column<T> = SdTableColumnNormal<T>;
type Slot<T> = { column: Column<T> } | { text: string };
/** What a phone card shows. */
export interface CardView<T> {
  /** Without one the card shows the label of the row. */
  title?: Slot<T>;
  subtitle?: Slot<T>;
  badge?: { column: Column<T> } | { data: SdBadgeData };
  /** With `highlight` the first one stands out. */
  fields: Column<T>[];
  highlight: boolean;
  /** Fields before the button "more fields". */
  most: number;
}
const defaultFields = 4;

type Template<T> = Exclude<NonNullable<NonNullable<SdTableOption<T>['mobile']>['template']>, false>;
/** How a phone draws the rows: with a template of the table, with cards made from its columns, or as a table. */
export function cardTemplate<T>(option: SdTableOption<T>, auto: boolean): Template<T> | 'auto' | undefined {
  const template = option.mobile?.template;
  if (typeof template === 'function' || (template && typeof template.data === 'function')) return template;
  return template === undefined && auto ? 'auto' : undefined;
}

const warned = new WeakMap<object, Set<string>>();
/** One warning for each table and problem, not for each row. */
function warnOnce(owner: object, message: string, ...details: unknown[]) {
  const known = warned.get(owner) ?? new Set();
  warned.set(owner, known);
  if (known.has(message)) return;
  known.add(message);
  console.warn('[SdTable] ' + message, ...details);
}

/** The slots of `mobile.template.data` with their columns. A field without a column loses its place. */
export function dataView<T>(
  option: SdTableOption<T>,
  columns: readonly SdTableColumn<T>[],
  data: SdTableMobileCardData<T>,
): CardView<T> {
  const all = leafColumns(columns);
  const find = (field: string | undefined) => {
    if (field === undefined) return;
    const column = all.find((item) => item.field === field);
    if (!column) warnOnce(option, `mobile.template.data names "${field}", which is not a column.`);
    return column;
  };
  const slot = (text: SdTableMobileText<T> | undefined): Slot<T> | undefined => {
    if (text && typeof text === 'object') return { text: text.text };
    const column = find(text);
    return column && { column };
  };
  const badgeOf = (): CardView<T>['badge'] => {
    const { badge } = data;
    if (badge && typeof badge === 'object') return { data: badge };
    const column = find(badge);
    return column && { column };
  };
  const first = find(data.highlight);
  const rest = (data.fields ?? []).flatMap((field) => find(field) ?? []);
  const { maxFields } = data;
  return {
    title: slot(data.title),
    subtitle: slot(data.subtitle),
    badge: badgeOf(),
    fields: [...new Set(first ? [first, ...rest] : rest)],
    highlight: !!first,
    most: typeof maxFields === 'number' && maxFields >= 0 ? Math.floor(maxFields) : defaultFields,
  };
}

/** A card made from the columns on screen: the `rowKey` as title, a badge, a text below the title, then the rest. */
export function autoView<T>(shown: readonly Column<T>[], rowKey?: string): CardView<T> {
  const left = [...shown];
  const take = (column: Column<T> | undefined) => {
    if (column) left.splice(left.indexOf(column), 1);
    return column && { column };
  };
  const title = take(left.find((column) => column.field === rowKey) ?? left[0]);
  const badge = take(left.find((column) => !!column.useBadge));
  const subtitle = take(left.find((column) => column.type === 'string'));
  return { title, badge, subtitle, fields: left, highlight: false, most: defaultFields };
}

/** The card of one row. A `data` that fails gives the card made from the columns. */
export function cardView<T>(
  option: SdTableOption<T>,
  shown: readonly Column<T>[],
  read: () => SdTableMobileCardData<T>,
): CardView<T> {
  let data: SdTableMobileCardData<T>;
  try {
    data = read();
    if (!data || typeof data !== 'object') throw new TypeError('It returned no object.');
  } catch (error) {
    warnOnce(option, 'mobile.template.data failed. The card shows the columns instead.', error);
    return autoView(shown, option.rowKey);
  }
  // A renamed column keeps its name on the card. Hidden columns have their place as well: the application named them.
  const known = leafColumns(option.columns).map(
    (column) => shown.find(({ field }) => field === column.field) ?? column,
  );
  return dataView(option, known, data);
}
