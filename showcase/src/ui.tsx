import { IconCheck, IconCode, IconCopy, IconEye, IconRefreshCw } from './icons.js';
import { Fragment, useState, type ReactNode } from 'react';
import meta from 'virtual:sd-api';
import type { Member } from './metadata';

export function Snippet({ code }: { code: string }) {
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

export function Choice<T extends string>({
  label,
  values,
  labels,
  value,
  set,
}: {
  label: string;
  values: readonly T[];
  /** What the reader sees in place of the values. */
  labels?: Record<T, string>;
  value: T;
  set: (next: T) => void;
}) {
  return (
    <div className="option">
      <span>{label}</span>
      <div className="segments" role="group" aria-label={label}>
        {values.map((v) => (
          <button key={v} type="button" aria-pressed={v === value} onClick={() => set(v)}>
            {labels?.[v] ?? v}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Toggle({
  label,
  value,
  set,
}: {
  label: string;
  value: boolean;
  set: (next: boolean) => void;
}) {
  return (
    <label className="toggle">
      <input type="checkbox" role="switch" checked={value} onChange={(e) => set(e.target.checked)} />
      {label}
    </label>
  );
}

export function Playground({
  children,
  controls,
  code,
  onReset,
  feedback,
  wide,
  label = 'Thử trực tiếp',
}: {
  /** Names the region. Needed for a second playground on a page. */
  label?: string;
  children: ReactNode;
  controls: ReactNode;
  code: string;
  onReset: () => void;
  feedback?: ReactNode;
  /** The controls are below the example, which gets the whole width. */
  wide?: boolean;
}) {
  const [source, setSource] = useState(false);
  return (
    <section aria-label={label} className="playground">
      <div className="toolbar">
        <button aria-pressed={!source} onClick={() => setSource(false)}>
          <IconEye />
          Xem trước
        </button>
        <button aria-pressed={source} onClick={() => setSource(true)}>
          <IconCode />
          Mã nguồn
        </button>
        <button
          className="reset"
          onClick={() => {
            onReset();
            setSource(false);
          }}
        >
          <IconRefreshCw />
          Đặt lại
        </button>
      </div>
      <div className={wide ? 'playbody wide' : 'playbody'}>
        {source ? (
          <Snippet code={code} />
        ) : (
          <div className="stage">
            <div className="stage-inner">{children}</div>
            <div className="feedback" role="status">
              {feedback}
            </div>
          </div>
        )}
        <div className="panel">{controls}</div>
      </div>
    </section>
  );
}

function Members({ title, items }: { title: string; items: Member[] }) {
  if (!items.length) return null;
  return (
    <section className="members">
      <h3>{title}</h3>
      <table>
        <thead>
          <tr>
            <th>Tên</th>
            <th>Kiểu dữ liệu</th>
          </tr>
        </thead>
        <tbody>
          {items.map((m) => (
            <tr key={m.name}>
              <td>
                <code>{m.name}</code>
              </td>
              <td>
                <code>{m.type}</code>
                {m.description && <p>{m.description}</p>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
export function Reference({
  name,
  path,
  parts = [],
  children,
}: {
  name: string;
  path: string;
  /** Components that are only used inside the main one. */
  parts?: readonly string[];
  children?: ReactNode;
}) {
  const methods = meta.api[name + 'Ref'] ?? [];
  const entry = meta.parity.find((x) => x.name === name || x.name === name + 'Component');
  return (
    <>
      <h2>Import</h2>
      <Snippet code={`import { ${[name, ...parts].join(', ')} } from '@sdcorejs/react/${path}';`} />
      {children}
      <h2>API</h2>
      {[name, ...parts].map((part) => {
        const api = meta.api[part + 'Props'] ?? [];
        const owner = part === name ? '' : ' của ' + part;
        return (
          <Fragment key={part}>
            <Members title={'Thuộc tính' + owner} items={api.filter((m) => !m.name.startsWith('on'))} />
            <Members title={'Sự kiện' + owner} items={api.filter((m) => m.name.startsWith('on'))} />
          </Fragment>
        );
      })}
      <Members title="Phương thức" items={methods} />
      {entry && (
        <p className="note">
          Angular ·{' '}
          <a
            href={`https://github.com/sdcorejs/sdcorejs-angular/blob/${meta.inventorySha}/versions/v19/projects/sdcorejs-angular/${entry.angularPath}`}
          >
            {entry.angularPath}
          </a>{' '}
          · {entry.implementationStatus}
        </p>
      )}
    </>
  );
}
