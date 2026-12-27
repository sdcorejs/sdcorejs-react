// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/rules/form-generic-validation), MIT.
import type { SdFormGenericValidator } from '../models/form-generic-config.model.js';
import type { SdFormGenericValidation } from '../models/form-generic-schema.model.js';
import {
  sdEvaluateFilter,
  sdFormScope,
  sdIsEmptyFilter,
  type SdFormGenericFieldTypes,
} from './form-generic-filter.js';

export interface SdFormGenericValidationMessages {
  error: string[];
  warning: string[];
}

/** The result of `validate()`. Both lists are always there; only an `error` makes `valid` false. */
export interface SdFormGenericValidationResult {
  valid: boolean;
  messages: SdFormGenericValidationMessages;
}

export interface SdFormGenericValidationContext {
  value: Readonly<Record<string, unknown>>;
  variables: Readonly<Record<string, unknown>>;
  fieldTypes?: SdFormGenericFieldTypes;
  /** The IANA zone of the core configuration. Absent: the zone of the machine. */
  timeZone?: string;
  validators?: readonly SdFormGenericValidator[];
  /** The message for a validator that is not registered. The form is then not valid. */
  unregisteredMessage?: (validatorId: string) => string;
  /** The message for a validator that throws. */
  failedMessage?: (validatorId: string) => string;
}

const TIME_VALUE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** True for a canonical `HH:mm` time of day (00:00 to 23:59). */
export const sdIsTimeValue = (value: unknown): value is string =>
  typeof value === 'string' && TIME_VALUE.test(value);

/** Result of {@link sdParseJsonText}; blank text parses to `null`. */
export type SdJsonTextResult = { valid: true; value: unknown } | { valid: false };

/** Parses the text of a json field without throwing. */
export const sdParseJsonText = (text: string): SdJsonTextResult => {
  if (!text.trim()) return { valid: true, value: null };
  try {
    return { valid: true, value: JSON.parse(text) as unknown };
  } catch {
    return { valid: false };
  }
};

const defaultUnregistered = (id: string) => `Validator "${id}" is not registered.`;
const defaultFailed = (id: string) => `Validator "${id}" failed.`;

/** Run the form-level validations in the order they are declared. */
export const sdRunFormValidations = async (
  validations: readonly SdFormGenericValidation[] | null | undefined,
  context: SdFormGenericValidationContext,
): Promise<SdFormGenericValidationResult> => {
  const messages: SdFormGenericValidationMessages = { error: [], warning: [] };
  const scope = sdFormScope(context.value, context.variables);
  for (const validation of validations ?? []) {
    if (!validation) continue;
    // Fail closed — an alert level this version does not know is reported as an error, never dropped.
    const alert: keyof SdFormGenericValidationMessages = validation.alert === 'warning' ? 'warning' : 'error';
    if (validation.type === 'filter') {
      // A validation whose filter has no condition never fires (it would always report its message).
      if (
        !sdIsEmptyFilter(validation.filter) &&
        sdEvaluateFilter(validation.filter, scope, context.fieldTypes, context.timeZone)
      )
        messages[alert].push(validation.message);
      continue;
    }
    const validator = context.validators?.find((candidate) => candidate.id === validation.validator);
    if (!validator) {
      // A portal that forgot to register a validator must not let unchecked data through.
      messages.error.push((context.unregisteredMessage ?? defaultUnregistered)(validation.validator));
      continue;
    }
    try {
      const message = await validator.validate(context.value);
      if (message) messages[alert].push(message);
    } catch {
      messages.error.push((context.failedMessage ?? defaultFailed)(validation.validator));
    }
  }
  return { valid: messages.error.length === 0, messages };
};
