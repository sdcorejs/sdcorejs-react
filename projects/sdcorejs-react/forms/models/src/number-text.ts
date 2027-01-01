// Adapted from SDCoreJS Angular v19 at f10b97102 (forms/models/src/sd-number-text.ts), MIT.

/**
 * Reads a number that people paste or type, in both ways of writing it: `1.234,5` and `1,234.5`.
 *
 * `decimal` is the decimal separator of the format in use. That format is tried first and the other one only when the
 * text does not fit, so `1.234` is 1234 with `,` and 1.234 with `.`. The answer has `.` as its decimal separator and no
 * groups (`-1234.5`). It is undefined when the text is not one well-written number.
 */
export function readNumberText(text: string, decimal: '.' | ','): string | undefined {
  const compact = text.replace(/\s/g, '');
  const other = decimal === '.' ? ',' : '.';
  for (const [point, group] of [
    [decimal, other],
    [other, decimal],
  ] as const) {
    // A group of thousands never starts with 0, so `0.125` has decimals in both formats.
    const pattern = new RegExp(`^-?(?:\\d+|[1-9]\\d{0,2}(?:[${group}]\\d{3})+)(?:[${point}]\\d+)?$`);
    if (pattern.test(compact)) return compact.split(group).join('').replace(point, '.');
  }
  return undefined;
}

/** The decimal separator of a language. Any language that does not write a comma reads as one with a point. */
export function decimalOf(locale: string): '.' | ',' {
  const parts = new Intl.NumberFormat(locale).formatToParts(1.5);
  return parts.find(({ type }) => type === 'decimal')?.value === ',' ? ',' : '.';
}
