// Adapted from SDCoreJS Angular v19 at 085d4788d (components/ai-chat/src/ai-chat-text.component), MIT.
import { useMemo } from 'react';
import { SdButton } from '../../button/index.js';
import { GlyphCopy } from '../../icon/src/lucide.js';
import { markdownBlocks, type Inline } from './ai-chat.markdown.js';

interface ChatTextProps {
  markdown: string;
  /** The numbers of the sources, which stand after the last block that is no code. */
  citations: readonly number[];
  copyLabel: string;
  onCopy: (code: string) => void;
}

/** The text of an answer. HTML in it is only text. */
export function ChatText({ markdown, citations, copyLabel, onCopy }: ChatTextProps) {
  const blocks = useMemo(() => markdownBlocks(markdown), [markdown]);
  const last = blocks.reduce((found, { kind }, index) => (kind === 'code' ? found : index), -1);
  const cited = last < 0 ? blocks.length - 1 : last;
  const badges = citations.map((number, index) => (
    <sup key={index} className="sd-ai-chat-text__citation">
      {number}
    </sup>
  ));
  return (
    <div className="sd-ai-chat-text">
      {blocks.map((block, index) => {
        const after = index === cited && badges;
        if (block.kind === 'paragraph')
          return (
            <p key={index}>
              <Runs content={block.content} />
              {after}
            </p>
          );
        if (block.kind === 'code')
          return (
            <div key={index}>
              <div className="sd-ai-chat-text__code">
                <SdButton
                  size="sm"
                  type="text"
                  prefixIcon={<GlyphCopy />}
                  tooltip={copyLabel}
                  onClick={() => onCopy(block.code)}
                />
                {/* A long line scrolls, also with the keyboard. */}
                <pre tabIndex={0}>
                  <code>{block.code}</code>
                </pre>
              </div>
              {after}
            </div>
          );
        const List = block.ordered ? 'ol' : 'ul';
        return (
          <List key={index}>
            {block.items.map((item, at) => (
              <li key={at}>
                <Runs content={item} />
                {at === block.items.length - 1 && after}
              </li>
            ))}
          </List>
        );
      })}
    </div>
  );
}

function Runs({ content }: { content: readonly Inline[] }) {
  return content.map(({ kind, text, href }, index) => {
    if (kind === 'bold') return <strong key={index}>{text}</strong>;
    if (kind === 'code') return <code key={index}>{text}</code>;
    if (kind === 'text') return text;
    return (
      <a key={index} href={href} target="_blank" rel="noopener noreferrer">
        {text}
      </a>
    );
  });
}
