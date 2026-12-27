// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/utils/form-api-errors), MIT.
import { useMemo, useState } from 'react';
import { apiFieldErrors } from './api-error.js';

/** `lines.2.quantity` → value of that field. */
const valueAt = (value: unknown, path: string): unknown =>
  path
    .split('.')
    .reduce<unknown>(
      (current, key) =>
        current && typeof current === 'object' ? (current as Record<string, unknown>)[key] : undefined,
      value,
    );

const hasField = (value: unknown, path: string): boolean => {
  const keys = path.split('.');
  const last = keys.pop()!;
  const owner = keys.length ? valueAt(value, keys.join('.')) : value;
  return !!owner && typeof owner === 'object' && last in owner;
};

const sameValue = (left: unknown, right: unknown): boolean =>
  Object.is(left, right) || JSON.stringify(left) === JSON.stringify(right);

/** Field errors of the last failed save, to pass to the fields as `inlineError`. */
export interface FormApiErrors {
  /** Field → message, without the fields the user changed since the failure. */
  readonly errors: Readonly<Record<string, string>>;
  /** Keeps the field errors of `error`. Returns the fields of the form among them. */
  readonly set: (error: unknown) => string[];
  readonly clear: () => void;
}

/**
 * Field errors of a save that the API rejected (`errors: [{ field, message }]`, a field path such as `lines.2.quantity`
 * for a row). A field keeps its error until the user changes its value, so the next save is not blocked by an answer that
 * no longer applies. `value` holds the current values of the form, with a key for every field it shows.
 */
export function useFormApiErrors(value: object): FormApiErrors {
  const [failure, setFailure] = useState<{ errors: Record<string, string>; value: object } | null>(null);
  return useMemo(
    () => ({
      errors: Object.fromEntries(
        Object.entries(failure?.errors ?? {}).filter(([field]) =>
          sameValue(valueAt(value, field), valueAt(failure?.value, field)),
        ),
      ),
      set(error) {
        // A field the form does not show (`parentId` of a drawer opened under a parent) is left to the message of the caller.
        const errors = Object.fromEntries(
          Object.entries(apiFieldErrors(error)).filter(([field]) => hasField(value, field)),
        );
        setFailure({ errors, value });
        return Object.keys(errors);
      },
      clear: () => setFailure(null),
    }),
    [failure, value],
  );
}
