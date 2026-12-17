import { expect, it } from 'vitest';
import { sdFindHighlightRanges, sdNormalizeSearchText } from '../index.js';

it('folds case and accents and keeps the rest', () => {
  expect(sdNormalizeSearchText('Đà Nẵng, 2026!')).toBe('da nang, 2026!');
  expect(sdNormalizeSearchText('Cá')).toBe('ca');
  for (const empty of [null, undefined, '']) expect(sdNormalizeSearchText(empty)).toBe('');
});

it('reports ranges of the original text', () => {
  expect(sdFindHighlightRanges('Nguyễn Văn Đức', ' duc ')).toEqual([{ start: 11, end: 14 }]);
  // A combining mark belongs to its letter, an emoji is never cut in half.
  expect(sdFindHighlightRanges('😀 Cá ca', 'ca')).toEqual([
    { start: 3, end: 6 },
    { start: 7, end: 9 },
  ]);
  expect(sdFindHighlightRanges('aaa', 'aa')).toEqual([{ start: 0, end: 2 }]);
});

it('compares special characters literally and ignores a blank term', () => {
  expect(sdFindHighlightRanges('a(b)*', '(b)*')).toEqual([{ start: 1, end: 5 }]);
  for (const term of ['', '  ', '́', null, undefined]) expect(sdFindHighlightRanges('abc', term)).toEqual([]);
  expect(sdFindHighlightRanges(null, 'a')).toEqual([]);
});

it('finds nothing in a value that is not text', () => {
  for (const value of [12, {}, true]) {
    expect(sdNormalizeSearchText(value as never)).toBe('');
    expect(sdFindHighlightRanges(value as never, 'a')).toEqual([]);
    expect(sdFindHighlightRanges('a', value as never)).toEqual([]);
  }
});

it('joins matches that share one character', () => {
  // This syllable folds to three units.
  expect(sdFindHighlightRanges('각', 'ᄀ')).toEqual([{ start: 0, end: 1 }]);
  expect(sdFindHighlightRanges('ﷺ', 'ﷺ')).toEqual([{ start: 0, end: 1 }]);
});
