// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/presets/form-generic-presets), MIT.
import { VALIDATION_PATTERNS } from '@sdcorejs/utils/constants';
import type { ValidationPatternType } from '@sdcorejs/utils/models';
import type { SdFormGenericNumber, SdFormGenericTextfield } from '../models/form-generic-field.model.js';
import { sdNumberPrecision } from '../rules/form-generic-display.js';

export {
  SD_FORM_GENERIC_PASSWORD_MASK,
  sdNumberPrecision,
  sdNumberSuffix,
} from '../rules/form-generic-display.js';

/**
 * The kinds of text and number of the generic form. One place decides the attributes of the native input, the
 * validation and the display of `textfield.subtype` and `number.subtype`, for the builder and the renderer.
 *
 * Patterns are not repeated: email, phone and url use `VALIDATION_PATTERNS` of `@sdcorejs/utils`. The extra
 * checks (digits of a phone number, decimals) are here.
 */

/** A failed check: a text key with its parameters. The renderer translates it. */
export interface SdFormGenericPresetError {
  key: string;
  params?: Record<string, string | number>;
}

/** The attributes of the native `<input>` for a kind of text. */
export interface SdFormGenericTextInputSpec {
  type: 'text' | 'email' | 'tel' | 'url' | 'password';
  inputmode?: 'text' | 'email' | 'tel' | 'url';
  autocomplete?: string;
}

/** The fewest and most digits of a phone number (E.164 allows 15). */
export const SD_FORM_GENERIC_PHONE_DIGITS = { min: 7, max: 15 } as const;

const patternOf = (type: ValidationPatternType): RegExp | undefined => {
  const pattern = VALIDATION_PATTERNS.find((item) => item.type === type)?.pattern;
  return pattern ? new RegExp(pattern) : undefined;
};

const isEmptyValue = (value: unknown): boolean => value === undefined || value === null || value === '';

/** The kind of text in effect. `undefined` and unknown kinds are `'text'`. */
export const sdTextSubtype = (
  component: Pick<SdFormGenericTextfield, 'subtype'> | undefined | null,
): NonNullable<SdFormGenericTextfield['subtype']> => {
  const subtype = component?.subtype;
  return subtype === 'email' || subtype === 'phone' || subtype === 'url' || subtype === 'password'
    ? subtype
    : 'text';
};

/** The attributes of the native input for a kind of text. */
export const sdTextInputSpec = (
  component: Pick<SdFormGenericTextfield, 'subtype'> | undefined | null,
): SdFormGenericTextInputSpec => {
  switch (sdTextSubtype(component)) {
    case 'email':
      return { type: 'email', inputmode: 'email', autocomplete: 'email' };
    case 'phone':
      return { type: 'tel', inputmode: 'tel', autocomplete: 'tel' };
    case 'url':
      return { type: 'url', inputmode: 'url', autocomplete: 'url' };
    case 'password':
      // A form that end users design usually sets a new password, so the browser must not fill in the saved
      // password of the person at the keyboard.
      return { type: 'password', autocomplete: 'new-password' };
    default:
      return { type: 'text' };
  }
};

/**
 * Check a value by its kind of text. An empty value is always valid here; `required` decides about it.
 * Only reads the value (trimmed for the check) and never writes a normalized one back.
 */
export const sdValidateTextPreset = (
  component: Pick<SdFormGenericTextfield, 'subtype' | 'validation'> | undefined | null,
  value: unknown,
): SdFormGenericPresetError | null => {
  if (isEmptyValue(value)) return null;
  const text = String(value).trim();
  switch (sdTextSubtype(component)) {
    case 'email': {
      const email = patternOf('EMAIL');
      return email && !email.test(text) ? { key: 'core.validator.email.error' } : null;
    }
    case 'phone': {
      if (component?.validation?.phoneCountry === 'VN') {
        // VN_PHONE takes no spaces, dots or dashes, and people type "0912 345 678". They are dropped for the check
        // only; the value stays as typed.
        const vnPhone = patternOf('VN_PHONE');
        const compact = text.replace(/[\s.\-()]/g, '');
        return vnPhone && !vnPhone.test(compact) ? { key: 'core.validator.vn-phone.error' } : null;
      }
      const phone = patternOf('PHONE');
      const digits = text.replace(/\D/g, '').length;
      const validShape = !phone || phone.test(text);
      const validLength =
        digits >= SD_FORM_GENERIC_PHONE_DIGITS.min && digits <= SD_FORM_GENERIC_PHONE_DIGITS.max;
      return validShape && validLength ? null : { key: 'core.validator.phone.error' };
    }
    case 'url': {
      const url = patternOf('URL');
      return url && !url.test(text) ? { key: 'core.validator.url.error' } : null;
    }
    default:
      return null;
  }
};

/**
 * Whether this kind of text checks its value (email, phone, url). Only those get a validator, so other fields
 * are never pending while someone types.
 */
export const sdTextPresetValidates = (
  component: Pick<SdFormGenericTextfield, 'subtype'> | undefined | null,
): boolean => {
  const subtype = sdTextSubtype(component);
  return subtype === 'email' || subtype === 'phone' || subtype === 'url';
};

/**
 * Whether `validation.pattern.value` compiles, with the same `^…$` that the text field adds. A broken pattern
 * (such as `[A-Z`) would otherwise throw while the field renders.
 */
export const sdIsValidPattern = (pattern: string): boolean => {
  try {
    new RegExp(`${pattern.startsWith('^') ? '' : '^'}${pattern}${pattern.endsWith('$') ? '' : '$'}`);
    return true;
  } catch {
    return false;
  }
};

/** The kind of number in effect. `undefined` is a plain number. */
export const sdNumberSubtype = (
  component: Pick<SdFormGenericNumber, 'subtype'> | undefined | null,
): SdFormGenericNumber['subtype'] => {
  const subtype = component?.subtype;
  return subtype === 'integer' || subtype === 'decimal' || subtype === 'currency' || subtype === 'percent'
    ? subtype
    : undefined;
};

/**
 * Check a number by its kind: whole numbers and the number of decimals. `null` and empty are valid, and `0` is
 * a real value. Something that is no number (odd data) gives the general message.
 */
export const sdValidateNumberPreset = (
  component: Pick<SdFormGenericNumber, 'subtype' | 'precision'> | undefined | null,
  value: unknown,
): SdFormGenericPresetError | null => {
  if (isEmptyValue(value)) return null;
  const subtype = sdNumberSubtype(component);
  if (!subtype) return null;
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return { key: 'core.component.form-generic.validator.number' };
  if (subtype === 'integer') {
    return Number.isInteger(numeric) ? null : { key: 'core.component.form-generic.validator.integer' };
  }
  const precision = sdNumberPrecision(component);
  if (precision !== undefined && sdCountDecimals(numeric) > precision) {
    return { key: 'core.component.form-generic.validator.precision', params: { precision } };
  }
  return null;
};

/** Count the decimals of a finite number, also in the form `1e-7`. */
export const sdCountDecimals = (value: number): number => {
  if (!Number.isFinite(value) || Number.isInteger(value)) return 0;
  const text = value.toString().toLowerCase();
  if (text.includes('e-')) {
    const [base = '', exponent] = text.split('e-');
    return (base.split('.')[1]?.length ?? 0) + Number(exponent);
  }
  return text.split('.')[1]?.length ?? 0;
};
