import { describe, expect, it } from 'vitest';
import { matchPath, patternHref, patternSegments, queryOf } from './pattern-address.js';

describe('pattern addresses', () => {
  it('reads the parts below the base path and nothing outside it', () => {
    expect(patternSegments('/admin/pattern/product/a%2Fb/detail?x=1#top', '/admin/pattern')).toEqual([
      'product',
      'a/b',
      'detail',
    ]);
    expect(patternSegments('/pattern/', '/pattern/')).toEqual([]);
    expect(patternSegments('/patterns/product', '/pattern')).toBeNull();
    expect(patternSegments('/product/%E0%A4%A', '')).toBeNull();
  });

  it('compares them with the path of a screen', () => {
    expect(matchPath(':id/detail', ['12', 'detail'])).toEqual({ id: '12' });
    expect(matchPath(':id/detail', ['12', 'update'])).toBeNull();
    expect(matchPath(':id/detail', ['12', 'detail', 'more'])).toBeNull();
    expect(matchPath('', [])).toEqual({});
  });

  it('builds an address that reads back the same', () => {
    const href = patternHref('/admin/pattern/', ['order', 'a/b', 'detail'], {
      view: 'new',
      page: null,
      at: 0,
    });
    expect(href).toBe('/admin/pattern/order/a%2Fb/detail?view=new&at=0');
    expect(patternSegments(href, '/admin/pattern')).toEqual(['order', 'a/b', 'detail']);
    expect([...queryOf(href + '#top')]).toEqual([
      ['view', 'new'],
      ['at', '0'],
    ]);
    expect(patternHref('', [])).toBe('/');
  });
});
