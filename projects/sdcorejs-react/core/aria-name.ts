/** The two spellings of the accessible name of a component. */
interface AriaName {
  'aria-label'?: string | null;
  ariaLabel?: string | null;
}

/**
 * The name a component got for assistive technology. TypeScript accepts any attribute with a hyphen in JSX, so a
 * component that takes only `ariaLabel` would drop an `aria-label` without a word.
 */
export function ariaName(props: AriaName): string | undefined {
  return props['aria-label']?.trim() || props.ariaLabel?.trim() || undefined;
}
