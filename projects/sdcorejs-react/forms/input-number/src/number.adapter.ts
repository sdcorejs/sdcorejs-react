import { NumberUtilities } from '@sdcorejs/utils/fns';
import { readNumberText } from '../../models/src/number-text.js';
import type { SdInputNumberProps } from './input-number.types.js';

/** What the field shows, and the characters it was typed with. `1.2` shows as `1,2` until a digit makes it 1.234. */
export interface TypedNumber {
  readonly shown: string;
  readonly raw: string;
}
export interface NumberEdit {
  readonly value: number;
  readonly display: string;
  readonly raw: string;
  /** Characters at the end that the precision has no room for. */
  readonly cut: number;
}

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
  const editable = new RegExp('^' + sign + '\\d+(?:' + decimal + '\\d*)?$');
  const decimalsOf = (text: string) => text.split(decimalSeparator)[1]?.length ?? 0;
  /** Cuts the text, so the decimals beyond the precision do not round. */
  function cut(text: string) {
    const [whole = '', part] = text.split(decimalSeparator);
    return part === undefined || !digits ? whole : whole + decimalSeparator + part.slice(0, digits);
  }
  function edit(full: string, raw: string, text = full): NumberEdit | undefined {
    const [whole = '', part] = text.split(decimalSeparator);
    const value = Number(text.replace(decimalSeparator, '.'));
    if (!Number.isFinite(value)) return undefined;
    return {
      value,
      display: group(whole) + (part === undefined ? '' : decimalSeparator + part),
      raw,
      cut: full.length - text.length,
    };
  }
  /** One number in the format of the field, without groups, from what was typed so far. */
  function readRaw(raw: string) {
    if (!/^-?[.,\d]+$/.test(raw)) return undefined;
    const typed = raw.replace(/^-?(?=[.,])/, (start) => start + '0');
    // A separator that was just typed has no digits after it yet.
    let read = /[.,]$/.test(typed)
      ? readNumberText(typed + '0', decimalSeparator)?.slice(0, -1)
      : readNumberText(typed, decimalSeparator);
    // From the second one of a kind, separators can only be groups, also with an unfinished last one (`1.234.5`).
    if (read === undefined && /^-?[1-9]\d{0,2}([.,])\d{3}(?:\1\d{3})*\1\d{0,2}$/.test(typed))
      read = typed.replace(/[.,]/g, '');
    if (read === undefined) return undefined;
    const full = read.replace('.', decimalSeparator);
    const text = cut(full);
    return matches.test(text) ? edit(full, raw, text) : undefined;
  }
  /** `added` typed between two parts of what the field shows. Undefined when that does not lead to a number. */
  function insert(
    { shown, raw }: TypedNumber,
    before: string,
    added: string,
    after: string,
  ): NumberEdit | undefined {
    if (!after && before === shown && decimalsOf(shown) <= digits) {
      const next = readRaw(raw + added);
      if (next) return next;
    }
    // In the middle, or when the characters no longer make a number: go on from what is on screen.
    const next = readRaw(ungroup(before) + added + ungroup(after));
    const count = (value: string) => value.replace(/\D/g, '').length;
    // Decimals beyond the precision are cut, but one key must not cut digits that were there.
    return next && count(next.display) >= count(before + after) ? next : undefined;
  }
  return {
    decimalSeparator,
    thousandsSeparator,
    regexPattern,
    /** An input method may write a part of a number, such as the separator alone. */
    acceptsComposed: (text: string) => /^[.,\d]+$/.test(text) || matches.test(text),
    ungroup,
    insert,
    /** The field went from what it shows to `next`: by a key, an input method or the browser. */
    change(typed: TypedNumber, next: string): NumberEdit | undefined {
      const { shown } = typed;
      const limit = Math.min(shown.length, next.length);
      let start = 0;
      while (start < limit && shown[start] === next[start]) start++;
      let end = 0;
      while (end < limit - start && shown.at(-1 - end) === next.at(-1 - end)) end++;
      const added = next.slice(start, next.length - end);
      if (added) return insert(typed, next.slice(0, start), added, next.slice(next.length - end));
      // Only deleted. Without digits before the decimals there is a 0.
      const text = ungroup(next).replace(new RegExp('^-?(?=' + decimal + ')'), (start) => start + '0');
      return editable.test(text) ? edit(text, text) : undefined;
    },
    /** Pasted into the two parts of what the field shows. */
    paste(before: string, pasted: string, after: string): NumberEdit | undefined {
      const read = readNumberText(pasted, decimalSeparator);
      if (read === undefined) return undefined;
      const full = ungroup(before) + read.replace('.', decimalSeparator) + ungroup(after);
      if (!editable.test(full)) return undefined;
      const text = cut(full);
      const value = text.endsWith(decimalSeparator) ? text.slice(0, -1) : text;
      return edit(full, value, value);
    },
    format: (value?: number | null) => (value != null && Number.isFinite(value) ? (group(value) ?? '') : ''),
  } as const;
}
