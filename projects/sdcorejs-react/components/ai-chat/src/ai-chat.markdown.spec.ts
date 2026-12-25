// Ported from SDCoreJS Angular v19 at 085d4788d (components/ai-chat/src/ai-chat-text.component.spec), MIT.
import { describe, expect, it } from 'vitest';
import { otherRoute, safeAiLink } from './ai-chat.links.js';
import { markdownBlocks } from './ai-chat.markdown.js';

describe('safeAiLink', () => {
  it.each(['https://example.com/document#section', 'HTTP://example.com', '#section', '/help?q=1', ' /help '])(
    'takes %s',
    (link) => expect(safeAiLink(link)).toBe(link.trim()),
  );
  it.each([
    '//example.com/path',
    '/\\example.com',
    'data:text/html,text',
    'java\tscript:1',
    'javascript:alert(1)',
    'https://example.com/space here',
    'help',
    '',
    undefined,
  ])('refuses %s', (link) => expect(safeAiLink(link)).toBeNull());
});

describe('otherRoute', () => {
  it('names a page that is not the open one', () => {
    expect(otherRoute('/contracts/7', '/contracts/8')).toBe('/contracts/7');
    expect(otherRoute('/contracts/7', '/contracts/7?tab=terms#x')).toBeNull();
    expect(otherRoute('/contracts/7?tab=terms', '/contracts/7?tab=terms')).toBeNull();
    expect(otherRoute('/contracts/7?tab=terms', '/contracts/7')).toBe('/contracts/7?tab=terms');
    expect(otherRoute('//example.com', '/')).toBeNull();
    expect(otherRoute(undefined, '/')).toBeNull();
  });
});

describe('markdownBlocks', () => {
  it('splits paragraphs, lists and code', () => {
    const text = ['One', 'line', '', '- a', '* b', '1. c', '```ts', '- x', '', '```', 'End'].join('\r\n');
    expect(markdownBlocks(text)).toEqual([
      { kind: 'paragraph', content: [{ kind: 'text', text: 'One\nline' }] },
      { kind: 'list', ordered: false, items: [[{ kind: 'text', text: 'a' }], [{ kind: 'text', text: 'b' }]] },
      { kind: 'list', ordered: true, items: [[{ kind: 'text', text: 'c' }]] },
      { kind: 'code', code: '- x\n' },
      { kind: 'paragraph', content: [{ kind: 'text', text: 'End' }] },
    ]);
  });

  it('finds bold text, code and links, and leaves the rest alone', () => {
    expect(
      markdownBlocks('<b>x</b> **Bold** `a < b` [In](/help) [Bad](javascript:alert%281%29) *x*'),
    ).toEqual([
      {
        kind: 'paragraph',
        content: [
          { kind: 'text', text: '<b>x</b> ' },
          { kind: 'bold', text: 'Bold' },
          { kind: 'text', text: ' ' },
          { kind: 'code', text: 'a < b' },
          { kind: 'text', text: ' ' },
          { kind: 'link', text: 'In', href: '/help' },
          { kind: 'text', text: ' ' },
          { kind: 'text', text: 'Bad' },
          { kind: 'text', text: ' *x*' },
        ],
      },
    ]);
  });

  it('reads code that is not finished yet', () => {
    expect(markdownBlocks('```\nconst a = 1;')).toEqual([{ kind: 'code', code: 'const a = 1;' }]);
    expect(markdownBlocks('')).toEqual([]);
  });
});
