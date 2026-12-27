// Adapted from SDCoreJS Angular v19 at 085d4788d (components/view-tabs/src/view-tabs.format.ts), MIT.
const compactFormats = new Map<string, Intl.NumberFormat>();
const fullFormats = new Map<string, Intl.NumberFormat>();

function format(
  cache: Map<string, Intl.NumberFormat>,
  locale: string,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  let formatter = cache.get(locale);
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat(locale, options);
    } catch {
      formatter = new Intl.NumberFormat(undefined, options);
    }
    cache.set(locale, formatter);
  }
  return formatter;
}

/** Short count shown in the chip: `18`, `1.2K` / `1,2 N`, `1.3M` / `1,3 Tr`. */
export function compactCount(value: number, locale: string): string {
  return format(compactFormats, locale, { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

/** Full count for the accessible name and announcements: `1,200` / `1.200`. */
export function fullCount(value: number, locale: string): string {
  return format(fullFormats, locale, { maximumFractionDigits: 0 }).format(value);
}
