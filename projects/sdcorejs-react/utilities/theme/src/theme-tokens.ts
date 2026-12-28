const families = ['primary', 'secondary', 'info', 'success', 'warning', 'error'] as const;
const roles = ['', '-contrast', '-light', '-line', '-dark', '-dot', '-solid', '-solid-contrast'] as const;
const states = ['info', 'success', 'warning', 'error'] as const;

/**
 * Public color tokens, without the `--sd-` prefix. `control-ring`, `control-ring-error` and
 * `control-ring-error-focus` hold a shadow.
 */
export const SD_COLOR_TOKENS = Object.freeze([
  ...families.flatMap((family) => roles.map((role) => `${family}${role}` as const)),
  ...states.flatMap((state) => [`status-${state}-bg` as const, `status-${state}-fg` as const]),
  'black',
  'black-contrast',
  'surface',
  'surface-muted',
  'surface-subtle',
  'surface-inverse',
  'text',
  'text-secondary',
  'text-tertiary',
  'text-muted',
  'text-on-solid',
  'link',
  'mark',
  'border',
  'border-strong',
  'border-focus',
  'border-danger',
  'focus-ring-color',
  'disabled-bg',
  'disabled-text',
  'overlay-surface',
  'overlay-backdrop',
  'control-border',
  'control-border-hover',
  'control-border-focus',
  'control-border-disabled',
  'control-bg-disabled',
  'control-ring',
  'control-ring-error',
  'control-ring-error-focus',
] as const);

/** Name of a public color token, for example `primary`, `primary-light` or `status-error-fg`. */
export type SdColorToken = (typeof SD_COLOR_TOKENS)[number];

/**
 * Read the current value of color tokens, for a chart or a canvas. Tokens belong to SdCoreProvider, so
 * the default element is the first provider on the page. A derived value can be a `color-mix(...)`.
 * Tokens without a value are left out. The result is empty on the server.
 */
export function readSdTokens(
  element?: Element | null,
  tokens: readonly SdColorToken[] = SD_COLOR_TOKENS,
): Partial<Record<SdColorToken, string>> {
  const target = element ?? globalThis.document?.querySelector('.sd-core');
  const style = target?.ownerDocument.defaultView?.getComputedStyle(target);
  const result: Partial<Record<SdColorToken, string>> = {};
  for (const token of style ? tokens : []) {
    const value = style?.getPropertyValue(`--sd-${token}`).trim();
    if (value) result[token] = value;
  }
  return result;
}
