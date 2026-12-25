// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/models/form-generic-field.model), MIT.
import type { Filter } from '@sdcorejs/utils/models';

/**
 * The place of an element in the grid of 12 columns, for three widths of the form (not of the screen).
 *
 * - `span.desktop` is 12 by default, `span.tablet` follows desktop, `span.mobile` is 12.
 * - `newRow: true` always starts a new row, even when the row before it has room.
 */
export interface SdFormGenericLayout {
  span?: {
    desktop?: number;
    tablet?: number;
    mobile?: number;
  };
  newRow?: boolean;
}

/**
 * Conditions kept as a `Filter` of `@sdcorejs/utils` and checked against `{ ...value, ...variables }`.
 * Shown when (`visible` is absent or true) and (`hidden` is absent or false). `disabled` and `required` add to
 * the fixed flags.
 */
export interface SdFormGenericRules {
  visible?: Filter;
  hidden?: Filter;
  disabled?: Filter;
  required?: Filter;
}

/** The country whose phone format applies to `subtype: 'phone'`. Only `'VN'` for now. */
export type SdFormGenericPhoneCountry = 'VN';

/**
 * The limits of a field. `min` and `max`: numbers for `number`, `'today'` or an ISO date for `datetime`.
 */
export interface SdFormGenericFieldValidation {
  required?: boolean;
  min?: number | 'today' | (string & {});
  max?: number | 'today' | (string & {});
  minLength?: number;
  maxLength?: number;
  pattern?: { value: string; message?: string };
  /** The largest number of items of a chip-string or chip-calendar. */
  maxItems?: number;
  phoneCountry?: SdFormGenericPhoneCountry;
}

/** A fixed choice of a select or radio. */
export interface SdFormGenericOption {
  value: string;
  label: string;
  disabled?: boolean;
}

/** A structured reference to a value: another field, a variable or a constant. */
export type SdFormGenericValueRef =
  { field: string } | { variable: string } | { value: string | number | boolean };

/** A parameter of a catalog, an html query or an upload. Its value is a structured reference. */
export interface SdFormGenericParam {
  name: string;
  value: SdFormGenericValueRef;
}

/** When the user picks a catalog item, writes `item.data[from]` into the field `field`. */
export interface SdFormGenericFill {
  field: string;
  from: string;
}

/** The source of the choices: a fixed list, or a catalog registered in the configuration. */
export type SdFormGenericOptions =
  | { source: 'static'; items: SdFormGenericOption[] }
  | { source: 'catalog'; catalog: string; params?: SdFormGenericParam[]; fill?: SdFormGenericFill[] };

/**
 * The kind of text of a `textfield`. Absent or `'text'` is free text.
 * `'password'` hides the characters, takes no `defaultValue` and shows no value in view mode.
 */
export type SdFormGenericTextfieldSubtype = 'text' | 'email' | 'phone' | 'url' | 'password';

/**
 * The kind of number of a `number`. The value is always a number; symbols and separators are display only.
 * `'percent'` follows `SdInputNumber`: `10` means 10%.
 */
export type SdFormGenericNumberSubtype = 'integer' | 'decimal' | 'currency' | 'percent';

interface SdFormGenericFieldBase<TType extends string, TValue> {
  id: string;
  type: TType;
  key: string;
  label: string;
  placeholder?: string;
  helperText?: string;
  defaultValue?: TValue;
  layout?: SdFormGenericLayout;
  rules?: SdFormGenericRules;
  validation?: SdFormGenericFieldValidation;
  disabled?: boolean;
  /** Shows the value as text. Not the same as disabled. */
  viewed?: boolean;
  hidden?: boolean;
  /** The link in view mode. `${key}` in it is free text and does not change when a key is renamed. */
  hyperlink?: string;
}

export interface SdFormGenericTextfield extends SdFormGenericFieldBase<'textfield', string> {
  subtype?: SdFormGenericTextfieldSubtype;
}

export type SdFormGenericTextarea = SdFormGenericFieldBase<'textarea', string>;

export interface SdFormGenericNumber extends SdFormGenericFieldBase<'number', number> {
  subtype?: SdFormGenericNumberSubtype;
  /** The largest number of decimals. The kind of number decides when absent. */
  precision?: number;
  /** The currency of `subtype: 'currency'`, `VND` when absent. */
  currency?: string;
}

export interface SdFormGenericSelect extends SdFormGenericFieldBase<'select', string | string[]> {
  options: SdFormGenericOptions;
  multiple?: boolean;
}

export interface SdFormGenericRadio extends SdFormGenericFieldBase<'radio', string> {
  options: SdFormGenericOptions;
  direction?: 'row' | 'column';
}

export type SdFormGenericCheckbox = SdFormGenericFieldBase<'checkbox', boolean>;

export interface SdFormGenericDatetime extends SdFormGenericFieldBase<'datetime', string> {
  subtype?: 'date' | 'datetime';
}

export type SdFormGenericChipString = SdFormGenericFieldBase<'chip-string', string[]>;

export type SdFormGenericChipCalendar = SdFormGenericFieldBase<'chip-calendar', string[]>;

export interface SdFormGenericUpload extends SdFormGenericFieldBase<'upload', unknown> {
  accept?: 'file' | 'image';
  source?: 'ALL' | 'PHOTO_LIBRARY' | 'CAPTURE';
  extensions?: string[];
  maxFiles?: number;
  maxSizeMb?: number;
  params?: SdFormGenericParam[];
}

/**
 * HTML content: fixed (`content` and `variables`), or from an html definition of the portal (`definition` and
 * `query`).
 */
export interface SdFormGenericHtml extends Omit<
  SdFormGenericFieldBase<'html', never>,
  'key' | 'defaultValue' | 'validation'
> {
  key?: string;
  definition?: string;
  content?: string;
  variables?: Record<string, string>;
  query?: SdFormGenericParam[];
}

/** Time of day stored as canonical `HH:mm`; `validation.min`/`max` take `HH:mm` boundaries. */
export type SdFormGenericTime = SdFormGenericFieldBase<'time', string>;

/** JSON edited as text in `sd-code-editor`; the stored value is the parsed JSON, never the text. */
export type SdFormGenericJson = SdFormGenericFieldBase<'json', unknown>;

export type SdFormGenericField =
  | SdFormGenericTextfield
  | SdFormGenericTextarea
  | SdFormGenericNumber
  | SdFormGenericSelect
  | SdFormGenericRadio
  | SdFormGenericCheckbox
  | SdFormGenericDatetime
  | SdFormGenericChipString
  | SdFormGenericChipCalendar
  | SdFormGenericUpload
  | SdFormGenericTime
  | SdFormGenericJson
  | SdFormGenericHtml;

export type SdFormGenericFieldType = SdFormGenericField['type'];
