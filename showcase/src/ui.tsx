import { Fragment, lazy, Suspense, useState, type ReactNode } from 'react';
import meta from 'virtual:sd-api';
import { IconCode, IconEye, IconRefreshCw } from './icons.js';
import { MemberTable } from './members';
import type { Member } from './metadata';
import { Extras } from './setup';
import { Snippet } from './snippet';

export { Snippet };
const Types = lazy(() => import('./types'));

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
      <MemberTable items={items} />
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
  const all = [name, ...parts];
  const methods = meta.api[name + 'Ref'] ?? meta.api[name + 'Handle'] ?? [];
  const entry = meta.parity.find((x) => x.name === name || x.name === name + 'Component');
  return (
    <>
      <Extras name={name} />
      <h2>Import</h2>
      <Snippet code={`import { ${all.join(', ')} } from '@sdcorejs/react/${path}';`} />
      {children}
      {(methods.length > 0 || all.some((part) => meta.api[part + 'Props']?.length)) && <h2>API</h2>}
      {all.map((part) => {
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
      <Suspense fallback={null}>
        <Types names={all} path={path} />
      </Suspense>
      {entry && (
        <p className="note">
          Angular ·{' '}
          <a
            href={`https://github.com/sdcorejs/sdcorejs-angular/blob/${meta.inventorySha}/versions/v19/projects/sdcorejs-angular/${entry.angularPath}`}
          >
            {entry.angularPath}
          </a>{' '}
        </p>
      )}
    </>
  );
}
