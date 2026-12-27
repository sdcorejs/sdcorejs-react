// Adapted from SDCoreJS Angular v19 at 085d4788d (components/ai-chat/src/ai-chat-text.component), MIT.
import { safeAiLink } from './ai-chat.links.js';

export interface Inline {
  readonly kind: 'text' | 'bold' | 'code' | 'link';
  readonly text: string;
  readonly href?: string;
}
export type MarkdownBlock =
  | { readonly kind: 'paragraph'; readonly content: readonly Inline[] }
  | { readonly kind: 'list'; readonly ordered: boolean; readonly items: readonly (readonly Inline[])[] }
  | { readonly kind: 'code'; readonly code: string };

function inline(text: string): Inline[] {
  const parts: Inline[] = [];
  let offset = 0;
  for (const match of text.matchAll(/`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/gu)) {
    const [all, code, bold, label = '', address] = match;
    if (match.index > offset) parts.push({ kind: 'text', text: text.slice(offset, match.index) });
    const href = safeAiLink(address);
    if (code) parts.push({ kind: 'code', text: code });
    else if (bold) parts.push({ kind: 'bold', text: bold });
    else parts.push(href ? { kind: 'link', text: label, href } : { kind: 'text', text: label });
    offset = match.index + all.length;
  }
  if (offset < text.length) parts.push({ kind: 'text', text: text.slice(offset) });
  return parts;
}

const ITEM = /^\s*(?:[-*]|(\d+)\.)\s+(.+)$/u;
const FENCE = '```';

/** Paragraphs, lists, code, bold text and links. Everything else, HTML too, stays as it was written. */
export function markdownBlocks(markdown: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  const lines = markdown.split(/\r?\n/u);
  let index = 0;
  while (index < lines.length) {
    const line = lines[index++]!;
    const item = ITEM.exec(line);
    if (line.startsWith(FENCE)) {
      const code: string[] = [];
      while (index < lines.length && !lines[index]!.startsWith(FENCE)) code.push(lines[index++]!);
      index++;
      blocks.push({ kind: 'code', code: code.join('\n') });
    } else if (item) {
      const ordered = !!item[1];
      const items = [inline(item[2]!)];
      while (index < lines.length) {
        const next = ITEM.exec(lines[index]!);
        if (!next || !!next[1] !== ordered) break;
        items.push(inline(next[2]!));
        index++;
      }
      blocks.push({ kind: 'list', ordered, items });
    } else if (line.trim()) {
      const paragraph = [line];
      for (; index < lines.length; index++) {
        const next = lines[index]!;
        if (!next.trim() || ITEM.test(next) || next.startsWith(FENCE)) break;
        paragraph.push(next);
      }
      blocks.push({ kind: 'paragraph', content: inline(paragraph.join('\n')) });
    }
  }
  return blocks;
}
