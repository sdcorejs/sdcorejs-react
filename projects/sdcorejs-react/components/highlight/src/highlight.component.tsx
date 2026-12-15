import { Fragment } from 'react';

export interface SdHighlightProps {
  text?: string | number | null;
  term?: string | null;
}

/** An exact slice of the original text, before HTML escaping. */
export interface SdHighlightSegment {
  readonly text: string;
  readonly match: boolean;
}

function fold(point: string) {
  return point
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

/** Split on literal, accent-insensitive matches without dropping punctuation or combining marks. */
export function sdHighlightSegments(
  raw: SdHighlightProps['text'],
  term?: string | null,
): readonly SdHighlightSegment[] {
  const text = String(raw ?? '');
  if (!text) return [];
  const needle = Array.from(term?.trim() ?? '', fold).join('');
  if (!needle) return [{ text, match: false }];

  // A normalized point may expand to several UTF-16 units or attach to a previous point.
  const units: { start: number; end: number }[] = [];
  let normalized = '';
  let offset = 0;
  for (const point of text) {
    const value = fold(point);
    const span = { start: offset, end: offset + point.length };
    offset = span.end;
    const previous = units.at(-1);
    if (!value && previous) previous.end = offset;
    for (let i = 0; i < value.length; i++) units.push(span);
    normalized += value;
  }

  const result: SdHighlightSegment[] = [];
  let cursor = 0;
  for (let i = normalized.indexOf(needle); i >= 0; i = normalized.indexOf(needle, i + needle.length)) {
    const first = units[i],
      last = units[i + needle.length - 1];
    if (!first || !last) break;
    if (first.start < cursor) {
      const previous = result.pop();
      result.push({ text: (previous?.text ?? '') + text.slice(cursor, last.end), match: true });
    } else {
      if (cursor < first.start) result.push({ text: text.slice(cursor, first.start), match: false });
      result.push({ text: text.slice(first.start, last.end), match: true });
    }
    cursor = last.end;
  }
  if (cursor < text.length) result.push({ text: text.slice(cursor), match: false });
  return result;
}

/** Render plain text with non-overlapping matches wrapped in semantic mark elements. */
export function SdHighlight({ text, term }: SdHighlightProps) {
  return (
    <span className="sd-highlight">
      {sdHighlightSegments(text, term).map((part, i) =>
        part.match ? (
          <mark className="sd-highlight-mark" key={i}>
            {part.text}
          </mark>
        ) : (
          <Fragment key={i}>{part.text}</Fragment>
        ),
      )}
    </span>
  );
}
