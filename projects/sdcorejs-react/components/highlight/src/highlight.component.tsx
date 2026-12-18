import { Fragment } from 'react';
import { sdFindHighlightRanges } from '../../../utilities/extensions/src/text-search.js';

export interface SdHighlightProps {
  text?: string | number | null;
  term?: string | null;
}

/** An exact slice of the original text, before HTML escaping. */
export interface SdHighlightSegment {
  readonly text: string;
  readonly match: boolean;
}

/** Split on literal, accent-insensitive matches without dropping punctuation or combining marks. */
export function sdHighlightSegments(
  raw: SdHighlightProps['text'],
  term?: string | null,
): readonly SdHighlightSegment[] {
  const text = String(raw ?? '');
  const result: SdHighlightSegment[] = [];
  let cursor = 0;
  for (const { start, end } of sdFindHighlightRanges(text, term)) {
    if (cursor < start) result.push({ text: text.slice(cursor, start), match: false });
    result.push({ text: text.slice(start, end), match: true });
    cursor = end;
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
