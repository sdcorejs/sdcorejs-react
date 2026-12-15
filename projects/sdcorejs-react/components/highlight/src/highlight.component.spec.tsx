import '@testing-library/jest-dom/vitest';
import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { SdHighlight, sdHighlightSegments } from '../index.js';

it('preserves literal markup and original Unicode slices', () => {
  const raw = '😀<b>Đức</b> Đức';
  const { container, rerender } = render(<SdHighlight text={raw} term=" DUC " />);
  expect(container.textContent).toBe(raw);
  expect(container.querySelector('b')).toBeNull();
  expect(Array.from(container.querySelectorAll('mark'), (m) => m.textContent)).toEqual(['Đức', 'Đức']);
  rerender(<SdHighlight text="A[[" term="[" />);
  expect(container.querySelectorAll('mark')).toHaveLength(2);
  rerender(<SdHighlight text={0} term="0" />);
  expect(container.querySelector('mark')).toHaveTextContent('0');
  expect(sdHighlightSegments(null, '')).toEqual([]);
  expect(sdHighlightSegments('Cafe\u0301', 'cafe')).toEqual([{ text: 'Cafe\u0301', match: true }]);
  expect(sdHighlightSegments('a', '\u0301')).toEqual([{ text: 'a', match: false }]);
  expect(sdHighlightSegments('aaa', 'aa')).toEqual([
    { text: 'aa', match: true },
    { text: 'a', match: false },
  ]);
});
