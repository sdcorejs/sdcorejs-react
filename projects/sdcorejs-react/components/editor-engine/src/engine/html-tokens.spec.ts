import { describe, expect, it } from 'vitest';
import { htmlTokens } from './html-tokens.js';

/** `<a href>` as `a+`, `</a>` as `/a`, and what is no tag in brackets. */
const read = (source: string) =>
  htmlTokens(source)
    .map((token) => {
      if (!('name' in token)) return `[${token.type}]`;
      return (token.type === 'end' ? '/' : '') + token.name + (token.attributes ? '+' : '');
    })
    .join(' ');

// 800,000 random texts gave the same as parse5 8.1.1 when this was written.
describe('htmlTokens', () => {
  it('reads tags as a browser does', () => {
    expect(read('<P Title="note">Hello <b>world</b></P>')).toBe('p+ b /b /p');
    expect(read(`<a href='x>' data-a=1 disabled>x</a>`)).toBe('a+ /a');
    expect(read('<img/src="x"/onerror="y"><br/><hr />')).toBe('img+ br hr');
    expect(read('<p title="a > b"><i ="x">')).toBe('p+ i+');
    expect(read('</p class="x">')).toBe('/p+');
  });

  it('takes no tags from texts that are none', () => {
    expect(read('1 < 2 and </ 3>')).toBe('[comment]');
    expect(read('<textarea><b>x</b></textarea><i>')).toBe('textarea /textarea i');
    expect(read('<script>if (a<b) "</b>"</script><i>')).toBe('script /script i');
    expect(read('<style><b></style>')).toBe('style /style');
  });

  it('tells comments and document types', () => {
    expect(read('<!doctype html><!-- <b> --><i>')).toBe('[doctype] [comment] i');
    expect(read('<!--><b>--><i>')).toBe('[comment] b i');
    expect(read('<?xml version="1.0"?><b>')).toBe('[comment] b');
  });

  it('leaves out a tag that does not end', () => {
    expect(read('<b><i title="')).toBe('b');
    expect(read('<b><i')).toBe('b');
  });
});
