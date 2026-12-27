// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/pipes/hyperlink.pipe), MIT.
import { Utilities } from '@sdcorejs/utils/fns';

/** `${key}` and `${a.b}`, as in `StringUtilities.templateToDisplay`. */
const TEMPLATE_TOKEN = /\$\{([A-Za-z0-9._-]*)\}/g;

/** Never throws: half of a UTF-16 pair (text that was cut off) becomes U+FFFD. */
const encode = (text: string): string => {
  try {
    return encodeURIComponent(text);
  } catch {
    return encodeURIComponent(text.replace(/[\uD800-\uDFFF]/g, '\uFFFD'));
  }
};

/**
 * The link of a field in view mode, with the values of the scope in place of `${key}`. Values are data that people
 * typed, so they are encoded: they cannot change the path or query (`../`, `?`, `#`) or make a template that starts with
 * `${x}` lead to another site.
 */
export const sdHyperlink = (
  hyperlink: string | null | undefined,
  scope: Readonly<Record<string, unknown>>,
): string =>
  (hyperlink ?? '').replace(TEMPLATE_TOKEN, (token, key: string) =>
    key ? encode(String(Utilities.getNestedValue(scope, key) ?? '')) : token,
  );
