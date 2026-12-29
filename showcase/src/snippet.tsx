import { useState } from 'react';
import { IconCheck, IconCopy } from './icons.js';
import { withImports } from './imports';

export function Snippet({ code: sample, bare }: { code: string; bare?: boolean }) {
  const code = bare ? sample : withImports(sample);
  const [copied, setCopied] = useState('');
  const pieces = code.split(/(".*?"|'.*?'|\b(?:const|import|from|return|function|type|export)\b|\bSd\w+\b)/g);
  return (
    <div className="snippet">
      <pre tabIndex={0}>
        <code>
          {pieces.map((part, i) => (
            <span
              key={i}
              className={
                /^['"]/.test(part) ? 'literal' : /^Sd/.test(part) ? 'symbol' : i % 2 ? 'keyword' : ''
              }
            >
              {part}
            </span>
          ))}
        </code>
      </pre>
      <button
        className="icon"
        type="button"
        title="Sao chép"
        aria-label="Sao chép"
        onClick={async (e) => {
          const el = e.currentTarget.previousElementSibling;
          try {
            await navigator.clipboard.writeText(code);
            setCopied(code);
          } catch {
            if (el) {
              const r = document.createRange();
              r.selectNodeContents(el);
              window.getSelection()?.removeAllRanges();
              window.getSelection()?.addRange(r);
            }
          }
        }}
      >
        {copied === code ? <IconCheck /> : <IconCopy />}
      </button>
    </div>
  );
}
