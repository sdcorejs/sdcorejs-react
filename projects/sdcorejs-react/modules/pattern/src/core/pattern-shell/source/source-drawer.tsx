// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/core/pattern-shell/source), MIT.
import { useState } from 'react';
import { SdSideDrawer } from '../../../../../../components/side-drawer/index.js';
import { useResource } from '../../../utils/use-resource.js';
import { sourceFiles, sourceScope } from './source-scope.js';

export interface SourceDrawerProps {
  /** What was asked for. Undefined while the drawer is closed. */
  request: { readonly path?: string; readonly feature?: string } | undefined;
  onClose: () => void;
}

const load = async () => (await import('./pattern-source.generated.js')).PATTERN_SOURCE;

function Source({ path, feature }: { path?: string; feature?: string }) {
  const source = useResource('source', load);
  const [chosen, setChosen] = useState(path);
  const files = sourceFiles(Object.keys(source.value ?? {}), sourceScope(path, feature));
  const selected = (
    files.find((file) => file.path === chosen) ??
    files.find((file) => file.label === 'routes.tsx') ??
    files[0]
  )?.path;
  return (
    <div className="sd-pattern-source">
      <nav className="sd-pattern-source__files" aria-label="Tệp">
        {files.map((file) => (
          <button
            key={file.path}
            type="button"
            className="sd-pattern-source__file"
            aria-current={file.path === selected || undefined}
            onClick={() => setChosen(file.path)}
          >
            {file.label}
          </button>
        ))}
        {!files.length && (
          <span className="sd-pattern-source__empty">
            {source.state === 'loading' ? 'Đang tải…' : 'Không có tệp.'}
          </span>
        )}
      </nav>
      {selected && (
        <div className="sd-pattern-source__code" role="region" aria-label={selected} tabIndex={0}>
          <div className="sd-pattern-source__path">{selected}</div>
          <pre>
            <code>{source.value?.[selected]}</code>
          </pre>
        </div>
      )}
    </div>
  );
}

/**
 * "Xem source" of the sample toolbar: the code that runs on the current screen, read from the manifest that
 * `scripts/pattern-docs.mjs` builds from `features/`, `docs/` and `README.md`.
 */
export function SourceDrawer({ request, onClose }: SourceDrawerProps) {
  // The content stays while the drawer closes.
  const [last, setLast] = useState(request);
  if (request && request !== last) setLast(request);
  return (
    <SdSideDrawer
      open={!!request}
      onOpenChange={(open) => !open && onClose()}
      title={'Source · ' + sourceScope(last?.path, last?.feature).title}
      width="960px"
      autoId="pattern-source"
    >
      {last && <Source key={[last.path, last.feature].join()} {...last} />}
    </SdSideDrawer>
  );
}
