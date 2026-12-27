import { expect, it } from 'vitest';
import { countTextLength } from './text-length.js';

it('counts the letters without tags, pictures and captions', () => {
  expect(countTextLength('')).toBe(0);
  expect(
    countTextLength('<p>Hello <strong>world</strong></p><img alt="ignored"><figure>caption</figure>'),
  ).toBe(11);
  expect(countTextLength('<p title="a > b">&copy; &amp; 😀</p>')).toBe(6);
});
