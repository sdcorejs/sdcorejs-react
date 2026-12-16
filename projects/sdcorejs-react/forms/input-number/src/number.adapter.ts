import { NumberUtilities } from '@sdcorejs/utils/fns';
import type { SdInputNumberProps } from './input-number.types.js';

/** Keep the fraction as digits while editing, including unfinished separators and trailing zeroes. */
export function numberAdapter(
  format: SdInputNumberProps['format'],
  precision = 3,
  type?: SdInputNumberProps['type'],
) {
  const decimalSeparator = format === '1.234.567,89' ? ',' : '.';
  const thousandsSeparator = decimalSeparator === ',' ? '.' : ',';
  const group = decimalSeparator === ',' ? NumberUtilities.toVN : NumberUtilities.toISO;
  const digits = Number.isFinite(precision) ? Math.max(0, Math.trunc(precision)) : 3;
  const ungroup = (text: string) => text.split(thousandsSeparator).join('');
  const decimal = decimalSeparator === '.' ? '\\.' : ',';
  const thousand = thousandsSeparator === '.' ? '\\.' : ',';
  const sign = type === 'positive' ? '' : type === 'negative' ? '[-]' : '[-]?';
  const integer = '([0-9]+|[0-9]{1,3}(' + thousand + '[0-9]{3})+)';
  const fraction = digits ? '(' + decimal + '[0-9]{0,' + digits + '})?' : '';
  const regexPattern = sign + integer + fraction + '$';
  const matches = new RegExp('^' + regexPattern);
  function permitsKey(input: HTMLInputElement, key: string) {
    const { value, selectionStart, selectionEnd } = input;
    const before = value.slice(0, selectionStart ?? value.length);
    const after = value.slice(selectionEnd ?? value.length);
    let candidate = before + key + after;
    if (/^[0-9]$/.test(key) && matches.test(value)) candidate = ungroup(candidate);
    return (candidate === '-' && type !== 'positive') || matches.test(candidate);
  }
  function clipboard(text: string) {
    const clean = text.replace(/\s/g, '');
    for (const decimal of [decimalSeparator, thousandsSeparator]) {
      const pattern =
        decimal === '.'
          ? /^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/
          : /^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/;
      if (pattern.test(clean))
        return clean
          .split(decimal === '.' ? ',' : '.')
          .join('')
          .replace(decimal, decimalSeparator);
    }
  }
  function parse(raw: string, paste: boolean) {
    const text = ungroup(raw);
    const [integer = '', fraction, ...remaining] = text.split(decimalSeparator);
    if (remaining.length || !/^-?\d+$/.test(integer) || (fraction !== undefined && !/^\d*$/.test(fraction)))
      return;
    if ((type === 'positive' && integer.startsWith('-')) || (type === 'negative' && !integer.startsWith('-')))
      return;
    if (!paste && fraction !== undefined && (!digits || fraction.length > digits)) return;
    const suffix =
      fraction === undefined || (paste && (!digits || !fraction))
        ? ''
        : decimalSeparator + fraction.slice(0, digits);
    const value = Number((integer + suffix).replace(decimalSeparator, '.'));
    if (!Number.isFinite(value)) return;
    return { value, display: group(integer) + suffix };
  }
  return {
    decimalSeparator,
    thousandsSeparator,
    regexPattern,
    acceptsDisplay: (value: string) => matches.test(value),
    permitsKey,
    ungroup,
    clipboard,
    parse,
    format: (value?: number | null) => (value != null && Number.isFinite(value) ? (group(value) ?? '') : ''),
  } as const;
}
