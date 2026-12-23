// Adapted from SDCoreJS Angular v19 at 085d4788d (components/import-excel/src/import-excel.component.ts), MIT.
import { DateUtilities } from '@sdcorejs/utils/fns';
import type { SdI18n } from '../../../i18n/index.js';
import type { SdDateTimeService } from '../../../services/date-time/index.js';
import type {
  SdImportExcelItem,
  SdImportExcelOption,
  SdImportExcelValidation,
  SdUploadExcelColumn,
} from './import-excel.model.js';

export type ImportStatus = 'SUCCESS' | 'WARNING' | 'ERROR';
type Row = Record<string, unknown>;
type T = SdI18n['t'];
type Dates = Pick<SdDateTimeService, 'toFormat' | 'parse' | 'parseFrom' | 'fromWallClock'>;

export const isShown = ({ hidden }: { hidden?: boolean | (() => boolean) }) =>
  !(typeof hidden === 'function' ? hidden() : hidden);

export const statusOf = <R>({ meta }: SdImportExcelItem<R>): ImportStatus =>
  meta.errorMessages.length ? 'ERROR' : meta.warningMessages.length ? 'WARNING' : 'SUCCESS';

const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
/** Messages can hold HTML. What comes from the file stays text. */
const escape = (text: string) => text.replace(/[&<>]/g, (sign) => escapes[sign]!);
/** A message for a cell of a file, without tags. */
export const plainText = (html: string) =>
  new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, '\n'), 'text/html').body.textContent;

const empty = (value: unknown) => value === undefined || value === null || value === '';
const dateFormats = { date: 'dd/MM/yyyy', datetime: 'dd/MM/yyyy HH:mm', time: 'HH:mm' };
export const formatOf = (column: { type: keyof typeof dateFormats; format?: string }) =>
  column.format ?? dateFormats[column.type];
export const entriesOf = (value: unknown, divider: string) =>
  empty(value)
    ? []
    : String(value)
        .split(divider)
        .map((entry) => entry.trim())
        .filter(Boolean);

/** ExcelJS puts the clock of a date cell into the UTC fields of a `Date`. */
function dateCell(value: Date, dates: Dates): string {
  const clock = new Date(0);
  clock.setFullYear(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  clock.setHours(
    value.getUTCHours(),
    value.getUTCMinutes(),
    value.getUTCSeconds(),
    value.getUTCMilliseconds(),
  );
  return dates.fromWallClock(clock).toISOString();
}

/** The value of a cell in the type of its column, or what is wrong with it. */
function convert<R>(
  column: SdUploadExcelColumn<R>,
  given: unknown,
  t: T,
  dates: Dates,
): { value: unknown } | { error: string } {
  const say = (key: Parameters<T>[0], params?: Parameters<T>[1]) => ({ error: t(key, params) });
  const range = (
    value: number,
    shown: unknown,
    min?: unknown,
    max?: unknown,
    show = (bound: unknown) => bound,
  ) => {
    const text = String(shown);
    if (min !== undefined && value < Number(min))
      return say('core.component.import-excel.below-min', { value: text, min: String(show(min)) });
    if (max !== undefined && value > Number(max))
      return say('core.component.import-excel.above-max', { value: text, max: String(show(max)) });
    return undefined;
  };
  switch (column.type) {
    case 'string': {
      const value = empty(given) ? '' : String(given);
      if (column.minlength !== undefined && value.length < column.minlength)
        return say('core.component.import-excel.min-length', { min: column.minlength });
      if (column.maxlength !== undefined && value.length > column.maxlength)
        return say('core.component.import-excel.max-length', { max: column.maxlength });
      if (value && column.pattern && !new RegExp(`^(?:${column.pattern})$`).test(value))
        return say('core.component.import-excel.invalid-value', { value });
      return { value };
    }
    case 'number': {
      if (empty(given)) return { value: undefined };
      const value = typeof given === 'number' ? given : Number(String(given).trim() || NaN);
      if (!Number.isFinite(value) || typeof given === 'boolean')
        return say('core.component.import-excel.not-a-number', { value: String(given) });
      return range(value, value, column.min, column.max) ?? { value };
    }
    case 'bool': {
      if (empty(given)) return { value: undefined };
      const text = String(given).toLowerCase().trim();
      if (text === 'true' || text === '1') return { value: true };
      if (text === 'false' || text === '0') return { value: false };
      return say('core.component.import-excel.invalid-bool');
    }
    case 'values':
    case 'radio': {
      if (empty(given)) return { value: given };
      if (typeof given !== 'number' && typeof given !== 'string')
        return say('core.component.import-excel.invalid-value', { value: String(given) });
      if (column.checkValueInArray && !column.values.some((value) => String(value) === String(given)))
        return say('core.component.import-excel.value-not-in-list', {
          value: given,
          list: column.values.join(', '),
        });
      return { value: given };
    }
    case 'array': {
      const { length } = entriesOf(given, column.divideString);
      if (column.minlength !== undefined && length < column.minlength)
        return say('core.component.import-excel.min-length', { min: column.minlength });
      if (column.maxlength !== undefined && length > column.maxlength)
        return say('core.component.import-excel.max-length', { max: column.maxlength });
      return { value: given };
    }
    default: {
      if (empty(given)) return { value: given };
      let value: string | Date | null = null;
      if (given instanceof Date) value = isNaN(+given) ? null : dateCell(given, dates);
      else if (typeof given === 'string') {
        const format = formatOf(column);
        const parsed = dates.parseFrom(given, format);
        // Parsing accepts a 31st of April and moves it. Such a date is an error of the file.
        if (parsed && dates.toFormat(parsed, format) === given) value = parsed;
        // Without a format only ISO text counts besides. 01/02 could be a day in January or in February.
        else if (!column.format && /^\d{4}-\d\d-\d\d/.test(given) && DateUtilities.isDate(given))
          value = given;
      }
      if (!value)
        return say('core.component.import-excel.invalid-date-format', {
          value: String(given),
          format: formatOf(column),
        });
      const { minDate, maxDate } = column;
      const at = dates.parse(value);
      const show = (date: unknown) => dates.toFormat(date, formatOf(column));
      return (at && range(+at, show(at), minDate, maxDate, show)) ?? { value };
    }
  }
}

/** Checks one row and puts typed values into its `data`. */
function checkRow<R extends object>(
  item: SdImportExcelItem<R>,
  columns: readonly SdUploadExcelColumn<R>[],
  t: T,
  dates: Dates,
) {
  const data = item.data as Row;
  for (const column of columns) {
    const { field, title, defaultValue, required } = column;
    if (defaultValue !== undefined) data[field] ??= defaultValue;
    let error: string | undefined;
    if (required && empty(data[field])) error = t('core.component.import-excel.required');
    else {
      const result = convert(column, data[field], t, dates);
      if ('error' in result) error = result.error;
      else data[field] = result.value;
    }
    if (error === undefined) continue;
    item.meta.error[field] = error;
    item.meta.errorMessages.push(`<strong>[${escape(title || field)}]</strong> ${escape(error)}`);
  }
}

/** Adds the messages of the application to their rows. A row that does not exist is left out. */
export function addMessages<R>(
  items: readonly SdImportExcelItem<R>[],
  messages: readonly SdImportExcelValidation[] | void | null,
  replace = false,
): SdImportExcelItem<R>[] {
  const next = items.map((item) => ({
    ...item,
    meta: {
      ...item.meta,
      ...(replace && { error: {}, warning: {} }),
      errorMessages: replace ? [] : [...item.meta.errorMessages],
      warningMessages: replace ? [] : [...item.meta.warningMessages],
    },
  }));
  for (const { idx, errorMessage, warningMessage } of Array.isArray(messages) ? messages : []) {
    const meta = next[idx]?.meta;
    if (errorMessage) meta?.errorMessages.push(errorMessage);
    if (warningMessage) meta?.warningMessages.push(warningMessage);
  }
  return next;
}

/** Turns the rows of a file into items and runs every check on them. A text says why the file is refused. */
export async function readItems<R extends object>(
  rows: readonly Row[],
  option: SdImportExcelOption<R>,
  t: T,
  dates: Dates,
  limit: number,
): Promise<SdImportExcelItem<R>[] | string> {
  // The file starts with the keys and the titles, and with descriptions when a column has one.
  const before = option.columns.some(({ description }) => description) ? 2 : 1;
  const filled = rows.length - before;
  if (filled <= 0) return t('core.component.import-excel.no-data-in-file');
  if (filled > limit) return t('core.component.import-excel.row-limit', { limit });
  let items = rows.slice(before).map<SdImportExcelItem<R>>((data, index) => ({
    data: { ...data } as R,
    meta: {
      excelIndex: index + before + 2,
      origin: { ...data } as R,
      error: {},
      warning: {},
      errorMessages: [],
      warningMessages: [],
    },
  }));
  if (option.transform) items = (await option.transform(items)) || items;
  const columns = option.columns.filter(isShown);
  for (const item of items) checkRow(item, columns, t, dates);
  const data = () => items.map((item) => item.data);
  if (option.validateItem) {
    const { validateItem } = option;
    const all = data();
    const messages = await Promise.all(
      items.map(async (item, idx): Promise<SdImportExcelValidation> => {
        if (item.meta.errorMessages.length) return { idx };
        try {
          return { ...(await validateItem(item.data, idx, all)), idx };
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error ?? '');
          return { idx, errorMessage: escape(reason || t('core.component.import-excel.generic-error')) };
        }
      }),
    );
    items = addMessages(items, messages);
  }
  if (option.validateItems && !items.some((item) => statusOf(item) === 'ERROR'))
    items = addMessages(items, await option.validateItems(data()));
  return items;
}
