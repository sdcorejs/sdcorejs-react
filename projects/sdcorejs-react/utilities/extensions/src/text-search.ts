// Adapted from SDCoreJS Angular v19 at 4aa403a1, MIT. See package LICENSE.

/** One match as a half-open range of UTF-16 offsets in the original text. */
export interface SdHighlightRange {
  readonly start: number;
  readonly end: number;
}

const marks = /[̀-ͯ]/g;
const fold = (point: string) =>
  // "đ" has no decomposed form.
  point.toLowerCase().normalize('NFD').replace(marks, '').replace(/đ/g, 'd');

/** Fold each code point and keep the source range of every resulting UTF-16 unit. */
function normalize(text: string) {
  const units: { start: number; end: number }[] = [];
  let value = '';
  let offset = 0;
  for (const point of text) {
    const folded = fold(point);
    const span = { start: offset, end: offset + point.length };
    offset = span.end;
    // A lone combining mark belongs to the letter before it.
    const previous = units.at(-1);
    if (!folded && previous) previous.end = offset;
    for (let i = 0; i < folded.length; i++) units.push(span);
    value += folded;
  }
  return { value, units };
}

/** Lower case without accents, for comparison. Spaces and punctuation stay. Nullish text is empty. */
export function sdNormalizeSearchText(value: string | null | undefined): string {
  return typeof value === 'string' ? normalize(value).value : '';
}

/**
 * Find every match from left to right, ignoring case and accents. Ranges do not overlap and index the
 * original text. The term is trimmed and compared literally. A blank term matches nothing.
 */
export function sdFindHighlightRanges(
  text: string | null | undefined,
  term: string | null | undefined,
): SdHighlightRange[] {
  // Cell values are often untyped. A number or an object has no match.
  if (typeof text !== 'string' || typeof term !== 'string') return [];
  const needle = sdNormalizeSearchText(term.trim());
  if (!needle) return [];
  const { value, units } = normalize(text);
  const ranges: { start: number; end: number }[] = [];
  for (let i = value.indexOf(needle); i >= 0; i = value.indexOf(needle, i + needle.length)) {
    const first = units[i],
      last = units[i + needle.length - 1];
    if (!first || !last) break;
    const previous = ranges.at(-1);
    // One code point can fold to several units, so two matches may share it.
    if (previous && first.start < previous.end) previous.end = Math.max(previous.end, last.end);
    else ranges.push({ start: first.start, end: last.end });
  }
  return ranges;
}
