// Adapted from SDCoreJS Angular v19 at 085d4788d (components/file-explorer/src/components/preview-panel), MIT.
import { useEffect, useState, type ComponentType } from 'react';
import { SdButton } from '../../button/index.js';
import {
  GlyphCircleAlert,
  GlyphDownload,
  GlyphLoading,
  GlyphRefreshCw,
  GlyphShare2,
} from '../../icon/src/lucide.js';
import { Picture } from '../../preview/src/media.js';
import { SdSideDrawer } from '../../side-drawer/index.js';
import { FileIcon, useTexts } from './explorer-actions.js';
import { useDescribe } from './explorer-items.js';
import type { ExplorerStore } from './file-explorer-store.js';
import type { SdFileExplorerPreviewSource } from './file-explorer.types.js';
import { iconName } from './file-explorer.utils.js';
import { allows, type ExplorerConfig, type ExplorerState } from './file-explorer-view.js';

interface PreviewProps<T> {
  store: ExplorerStore<T>;
  config: ExplorerConfig<T>;
  preview: ExplorerState<T>['preview'];
  /** The files. The folders beside them stay usable. */
  container: HTMLElement;
  compact: boolean;
  moving: boolean;
  autoId?: string;
  onClosed: (itemId: string) => void;
}
type Viewer = ComponentType<{ source: SdFileExplorerPreviewSource; name: string }>;
type Viewers = Record<'pdf' | 'video', Viewer>;

/** The viewers load with the first PDF file or video. */
const loadViewers = () =>
  import('../../preview/index.js').then(({ SdPreviewPdf, SdPreviewVideo }): Viewers => ({
    pdf: ({ source, name }) => (
      <SdPreviewPdf
        source={source}
        title={name}
        sidebar="none"
        showToolbar={false}
        downloadable={false}
        initialZoom="page-width"
      />
    ),
    video: ({ source, name }) => <SdPreviewVideo source={source} fileName={name} downloadable={false} />,
  }));
function useViewers(wanted: boolean) {
  const [viewers, setViewers] = useState<Viewers | 'failed'>();
  useEffect(() => {
    if (!wanted || typeof viewers === 'object') return;
    let active = true;
    loadViewers().then(
      (loaded) => active && setViewers(loaded),
      () => active && setViewers('failed'),
    );
    return () => {
      active = false;
    };
  }, [wanted, viewers]);
  return viewers;
}

/** The last value for as long as the panel that shows it closes. `forget` takes the closed panel off the page. */
export function useLast<V>(value: V | null) {
  const [last, keep] = useState(value);
  if (value && value !== last) keep(value);
  return [value ?? last, () => keep(null)] as const;
}

export function Preview<T>({
  store,
  config,
  container,
  compact,
  moving,
  autoId,
  onClosed,
  ...props
}: PreviewProps<T>) {
  const { text } = useTexts();
  const describe = useDescribe();
  const [preview, forget] = useLast(props.preview);
  const status = preview?.state.status;
  const viewers = useViewers(status === 'pdf' || status === 'video');
  if (!preview) return null;
  const { item, state } = preview;
  const { type, size, day } = describe(item);
  const id = autoId && autoId + '-preview';
  const buttonSize = compact ? 'sm' : 'md';

  const loading = (
    <div className="sd-file-explorer__stage-note" role="status">
      <GlyphLoading className="sd-file-explorer__busy" />
      <span>{text('preview.loading')}</span>
    </div>
  );
  function stage() {
    if (state.status === 'loading') return loading;
    if (state.status === 'image')
      return <Picture source={state.source} alt={item.name} onError={store.failPreview} />;
    if (state.status === 'pdf' || state.status === 'video') {
      if (!viewers) return loading;
      if (viewers !== 'failed') {
        const View = viewers[state.status];
        return <View source={state.source} name={item.name} />;
      }
    }
    if (state.status === 'unavailable')
      return (
        <div className="sd-file-explorer__stage-note">
          <FileIcon name={iconName(item)} size={64} />
          <strong>{text('preview.unavailable')}</strong>
          {config.download && <span>{text('preview.unavailable-hint')}</span>}
        </div>
      );
    return (
      <div className="sd-file-explorer__stage-note" role="alert">
        <GlyphCircleAlert className="sd-file-explorer__failed" />
        <strong>{text('preview.error')}</strong>
        {state.status === 'error' && state.reason && <span>{state.reason}</span>}
        {state.status === 'error' && (
          <SdButton
            type="outline"
            size="sm"
            prefixIcon={<GlyphRefreshCw />}
            title={text('retry')}
            autoId={id && id + '-retry'}
            onClick={store.retryPreview}
          />
        )}
      </div>
    );
  }
  const facts = [
    ['name', item.name],
    ['type', type],
    ['size', size],
    ['modified', day],
  ].filter(([, value]) => value);
  return (
    <SdSideDrawer
      open={!!props.preview}
      onOpenChange={(open) => !open && store.closePreview()}
      onClosed={() => {
        onClosed(item.id);
        forget();
      }}
      container={container}
      width="min(420px, 100%)"
      title={item.name}
      autoId={id}
      drawerClass="sd-file-explorer-preview"
      footer={
        (config.share || config.download) && (
          <>
            {config.share && (
              <SdButton
                type={config.download ? 'outline' : 'fill'}
                color={config.download ? 'secondary' : 'primary'}
                size={buttonSize}
                prefixIcon={<GlyphShare2 />}
                title={text('share')}
                disabled={moving || !allows(config.shareable, item)}
                autoId={id && id + '-share'}
                onClick={() => store.openShare(item)}
              />
            )}
            {config.download && (
              <SdButton
                type="fill"
                color="primary"
                size={buttonSize}
                prefixIcon={<GlyphDownload />}
                title={text('download')}
                disabled={moving || !allows(config.downloadable, item)}
                autoId={id && id + '-download'}
                onClick={() => store.download(item)}
              />
            )}
          </>
        )
      }
    >
      <div className="sd-file-explorer__detail">
        <div
          className="sd-file-explorer__stage"
          data-kind={state.status}
          aria-busy={status === 'loading' || undefined}
        >
          {stage()}
        </div>
        <dl className="sd-file-explorer__facts">
          {facts.map(([key, value]) => (
            <div key={key}>
              <dt>{text('meta.' + key)}</dt>
              <dd title={value}>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </SdSideDrawer>
  );
}
