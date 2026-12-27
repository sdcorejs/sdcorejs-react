// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/rules/form-generic-display), MIT.
import { EMPTY_STR } from '@sdcorejs/utils/constants';
import { SdDateTimeService } from '../../../../services/date-time/index.js';
import { NumberUtilities } from '@sdcorejs/utils/fns';
import type { SdFormGenericField, SdFormGenericNumber } from '../models/form-generic-field.model.js';

const machine = new SdDateTimeService();

// The read-only text of a field value, shared by the fields and `viewEntities`.
// Pure: catalog labels and the number format are passed in by the caller.

/** Stands for a password in view mode. */
export const SD_FORM_GENERIC_PASSWORD_MASK = '••••••••';

export type SdFormGenericNumberFormat = '1,234,567.89' | '1.234.567,89';

export interface SdFormGenericDisplayOptions {
  /** Labels by value for catalog choices, from `catalog.labels` or `catalog.load`. */
  labels?: Readonly<Record<string, string>>;
  /** The number format of the application (`format.number` of the core configuration). */
  numberFormat?: SdFormGenericNumberFormat;
  /** Formats a date in the time zone of the core configuration. Absent: the zone of the machine. */
  dateFormat?: (value: unknown, format: string) => string;
}

type NumberPreset = Pick<SdFormGenericNumber, 'subtype' | 'precision' | 'currency'>;

/**
 * The decimals when the kind of number says nothing. The same for the field and for view mode, so a value shows
 * the way it was entered.
 */
export const SD_FORM_GENERIC_DEFAULT_PRECISION = 3;

/** The decimals for a kind of number. `undefined` is the default of the field. */
export const sdNumberPrecision = (field: NumberPreset | null | undefined): number | undefined => {
  const subtype = field?.subtype;
  if (subtype === 'integer') return 0;
  const configured = field?.precision;
  if (typeof configured === 'number' && Number.isInteger(configured) && configured >= 0 && configured <= 10)
    return configured;
  if (subtype === 'currency') return 0;
  if (subtype === 'decimal' || subtype === 'percent') return 2;
  return undefined;
};

/** The text after a number: the currency code for `currency`, `%` for `percent`. */
export const sdNumberSuffix = (field: NumberPreset | null | undefined): string | undefined => {
  if (field?.subtype === 'currency') return (field.currency || 'VND').toString();
  if (field?.subtype === 'percent') return '%';
  return undefined;
};

const present = (value: unknown): boolean => value !== undefined && value !== null && value !== '';
const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : [value]).filter(present);

const formatNumber = (
  value: unknown,
  digits: number,
  format: SdFormGenericNumberFormat | undefined,
): string => {
  const fixed = NumberUtilities.isNumber(value) ? (+(value as number)).toFixed(digits) : null;
  return (format === '1.234.567,89' ? NumberUtilities.toVN(fixed) : NumberUtilities.toISO(fixed)) ?? '';
};

const optionLabels = (
  field: Extract<SdFormGenericField, { options: unknown }>,
  values: unknown[],
  labels: Readonly<Record<string, string>> | undefined,
): string => {
  if (field.options?.source === 'static') {
    return (field.options.items ?? [])
      .filter((item) => values.includes(item.value))
      .map((item) => item.label)
      .join(', ');
  }
  return values
    .map((value) => labels?.[String(value)])
    .filter(present)
    .join(', ');
};

/** The text of a field value in view mode. */
export const sdDisplayValue = (
  field: SdFormGenericField,
  value: unknown,
  options: SdFormGenericDisplayOptions = {},
): string => {
  if (!field?.key) return '';
  if (value === undefined || value === null) return EMPTY_STR;
  const dateFormat =
    options.dateFormat ?? ((input: unknown, format: string) => machine.toFormat(input, format));
  switch (field.type) {
    case 'textfield':
      if (field.subtype === 'password') return value ? SD_FORM_GENERIC_PASSWORD_MASK : EMPTY_STR;
      return (value as string) || EMPTY_STR;
    case 'textarea':
      return (value as string) || EMPTY_STR;
    case 'number': {
      const formatted = formatNumber(
        value,
        sdNumberPrecision(field) ?? SD_FORM_GENERIC_DEFAULT_PRECISION,
        options.numberFormat,
      );
      if (!formatted) return EMPTY_STR;
      const suffix = sdNumberSuffix(field);
      return suffix ? `${formatted} ${suffix}` : formatted;
    }
    case 'chip-string': {
      const items = listOf(value);
      return items.length ? items.join(', ') : EMPTY_STR;
    }
    case 'chip-calendar': {
      const items = listOf(value);
      return items.length
        ? items.map((item) => dateFormat(item, 'dd/MM/yyyy') || item).join(', ')
        : EMPTY_STR;
    }
    case 'time':
      return (value as string) || EMPTY_STR;
    case 'json':
      return JSON.stringify(value) ?? EMPTY_STR;
    case 'datetime':
      return dateFormat(value, field.subtype === 'datetime' ? 'dd/MM/yyyy HH:mm' : 'dd/MM/yyyy') || EMPTY_STR;
    case 'select':
    case 'radio': {
      const values = listOf(value);
      if (!values.length) return EMPTY_STR;
      return optionLabels(field, values, options.labels) || EMPTY_STR;
    }
    default:
      return '';
  }
};
