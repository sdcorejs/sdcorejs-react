// Adapted from SDCoreJS Angular v19 at 085d4788d (components/upload-file/src/components/preview), MIT.
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { sdIsSafeResourceUrl } from '../../../utilities/extensions/index.js';
import {
  GlyphChevronLeft,
  GlyphChevronRight,
  GlyphDownload,
  GlyphExternalLink,
  GlyphImageOff,
  GlyphLoading,
  GlyphRefreshCw,
  GlyphRotateCw,
  GlyphX,
  GlyphZoomIn,
  GlyphZoomOut,
} from '../../icon/src/lucide.js';
import { SdModal } from '../../modal/index.js';
import { useImageView } from '../../preview/src/use-image-view.js';
import { FileIcon, fileMeta } from './file-type.js';
import { useFileUrl } from './local-files.js';
import type { SdUploadFileItem, SdUploadFileKey } from './upload-file.types.js';

interface FileViewerProps {
  items: readonly SdUploadFileItem[];
  shown: SdUploadFileKey | undefined;
  open: boolean;
  onSelect: (key: SdUploadFileKey) => void;
  onClose: () => void;
  onDownload: (item: SdUploadFileItem) => void;
}
/** Shows the files of an upload field one at a time, on the whole screen. */
export function FileViewer({ open, onClose, ...props }: FileViewerProps) {
  const { t } = useSdI18n();
  const stage = useRef<HTMLDivElement>(null);
  const name = props.items.find(({ key }) => key === props.shown)?.name;
  return (
    <SdModal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      ariaLabel={name || t('core.component.upload-file.preview-title')}
      width="1200px"
      hideClose
      enableBackdropClose
      modalClass="sd-file-viewer"
      initialFocusRef={stage}
    >
      <Viewer {...props} stage={stage} onClose={onClose} />
    </SdModal>
  );
}

function Viewer({
  items,
  shown,
  stage,
  onSelect,
  onClose,
  onDownload,
}: Omit<FileViewerProps, 'open'> & { stage: RefObject<HTMLDivElement | null> }) {
  const { t, locale } = useSdI18n();
  const strip = useRef<HTMLDivElement>(null);
  const index = Math.max(
    0,
    items.findIndex(({ key }) => key === shown),
  );
  const item = items[index];
  const url = useFileUrl(item?.file, item?.url && sdIsSafeResourceUrl(item.url) ? item.url : undefined);
  const kind =
    !item || (!url && !item.file)
      ? 'other'
      : item.isImage
        ? 'image'
        : item.extension === 'pdf'
          ? 'pdf'
          : 'other';
  /** What happened to the address on show. A new file or another try starts again. */
  const [attempt, setAttempt] = useState(0);
  const source = kind === 'other' || !url ? undefined : url + '\n' + attempt;
  const [settled, setSettled] = useState<{ source: string; state: 'ready' | 'error' }>();
  const state = settled && settled.source === source ? settled.state : undefined;
  const ready = kind === 'image' && state === 'ready';
  const step = (by: number) => {
    const next = items[index + by];
    if (next) onSelect(next.key);
  };
  const view = useImageView({ stage, active: ready, onSwipe: step });
  const [seen, setSeen] = useState(item?.key);
  if (seen !== item?.key) {
    setSeen(item?.key);
    view.reset();
  }

  const film = useRef(false);
  useEffect(() => {
    const row = strip.current;
    const thumb = row?.children[index];
    if (!row || !(thumb instanceof HTMLElement)) return;
    row.scrollTo?.({ left: thumb.offsetLeft - (row.clientWidth - thumb.offsetWidth) / 2 });
    // The arrow keys move the focus along the small pictures.
    if (film.current) thumb.focus();
    film.current = false;
  }, [index]);

  if (!item) return null;
  const several = items.length > 1;
  const meta = fileMeta(item.extension, item.size, locale);
  const openTab = url && (() => window.open(url, '_blank', 'noopener,noreferrer'));
  const settle = (state: 'ready' | 'error') => source && setSettled({ source, state });

  const keys: Record<string, (() => void) | false> = {
    ArrowLeft: () => step(-1),
    ArrowRight: () => step(1),
    '+': ready && view.zoomIn,
    '=': ready && view.zoomIn,
    '-': ready && view.zoomOut,
    '0': ready && view.reset,
  };
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const run = keys[event.key];
    if (!run) return;
    event.preventDefault();
    film.current = !!strip.current?.contains(event.target as Node);
    run();
  }
  const button = (label: string, icon: ReactNode, onClick: () => void, disabled?: boolean) => (
    <button
      type="button"
      className="sd-file-viewer__button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {icon}
    </button>
  );
  const download = t('core.component.upload-file.viewer.download');
  const newTab = t('core.component.upload-file.viewer.open-new-tab');
  return (
    // The keys work wherever the focus is inside of the dialog.
    <div className="sd-file-viewer__frame" onKeyDown={onKeyDown}>
      <div className="sd-file-viewer__bar">
        <FileIcon extension={item.extension} />
        <div className="sd-file-viewer__title">
          <strong title={item.name}>{item.name}</strong>
          {meta && <span>{meta}</span>}
        </div>
        {several && (
          <span className="sd-file-viewer__position" aria-live="polite">
            <span className="sd-upload-file__hidden">
              {t('core.component.upload-file.viewer.position', { index: index + 1, total: items.length })}
            </span>
            <span aria-hidden="true">
              {index + 1} / {items.length}
            </span>
          </span>
        )}
        {ready && (
          <span className="sd-file-viewer__zoom">
            {button(
              t('core.component.upload-file.viewer.zoom-out'),
              <GlyphZoomOut />,
              view.zoomOut,
              !view.canZoomOut,
            )}
            <button
              type="button"
              className="sd-file-viewer__percent"
              title={t('core.component.upload-file.viewer.fit')}
              onClick={view.reset}
            >
              {view.percent}%
              <span className="sd-upload-file__hidden">
                {', ' + t('core.component.upload-file.viewer.fit')}
              </span>
            </button>
            {button(
              t('core.component.upload-file.viewer.zoom-in'),
              <GlyphZoomIn />,
              view.zoomIn,
              !view.canZoomIn,
            )}
            {button(t('core.component.upload-file.viewer.rotate'), <GlyphRotateCw />, () =>
              view.rotate('right'),
            )}
          </span>
        )}
        <span className="sd-file-viewer__actions">
          {button(download, <GlyphDownload />, () => onDownload(item))}
          {openTab && button(newTab, <GlyphExternalLink />, openTab)}
          {button(t('core.common.close'), <GlyphX />, onClose)}
        </span>
      </div>
      <div
        ref={stage}
        className="sd-file-viewer__stage"
        tabIndex={-1}
        data-kind={state === 'error' ? undefined : kind}
        data-zoomed={view.zoom > 1 || undefined}
        {...view.gestures}
      >
        {kind === 'other' || state === 'error' ? (
          <div className="sd-file-viewer__state" role={state === 'error' ? 'alert' : undefined}>
            {state === 'error' ? (
              <>
                <GlyphImageOff />
                <strong>{t('core.component.upload-file.viewer.load-error')}</strong>
                <span>{t('core.component.upload-file.viewer.load-error-hint')}</span>
              </>
            ) : (
              <>
                <FileIcon extension={item.extension} />
                <strong>{item.name}</strong>
                <span>
                  {[meta, t('core.component.upload-file.viewer.no-preview')].filter(Boolean).join(' · ')}
                </span>
              </>
            )}
            <span className="sd-file-viewer__choices">
              {state === 'error' && (
                <button type="button" onClick={() => setAttempt(attempt + 1)}>
                  <GlyphRefreshCw /> {t('core.component.upload-file.retry')}
                </button>
              )}
              <button type="button" onClick={() => onDownload(item)}>
                <GlyphDownload /> {download}
              </button>
            </span>
          </div>
        ) : (
          <>
            {!state && (
              <span className="sd-file-viewer__loading" role="status">
                <GlyphLoading /> {t('core.component.upload-file.viewer.loading')}
              </span>
            )}
            {url && kind === 'image' && (
              <img
                key={source}
                src={url}
                alt={item.name}
                draggable={false}
                data-loading={!state || undefined}
                style={{ transform: view.transform }}
                onLoad={() => settle('ready')}
                onError={() => settle('error')}
              />
            )}
            {url && kind === 'pdf' && (
              <iframe key={source} src={url} title={item.name} onLoad={() => settle('ready')} />
            )}
          </>
        )}
        {several && (
          <>
            <button
              type="button"
              className="sd-file-viewer__step"
              data-step="prev"
              disabled={index === 0}
              aria-label={t('core.component.upload-file.viewer.prev')}
              onClick={() => step(-1)}
            >
              <GlyphChevronLeft />
            </button>
            <button
              type="button"
              className="sd-file-viewer__step"
              data-step="next"
              disabled={index === items.length - 1}
              aria-label={t('core.component.upload-file.viewer.next')}
              onClick={() => step(1)}
            >
              <GlyphChevronRight />
            </button>
          </>
        )}
      </div>
      {several && (
        <div ref={strip} className="sd-file-viewer__strip">
          {items.map((entry) => (
            <button
              key={entry.key}
              type="button"
              aria-current={entry === item ? 'true' : undefined}
              aria-label={entry.name}
              title={entry.name}
              onClick={() => onSelect(entry.key)}
            >
              <FileThumb item={entry} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** The image itself, or the icon of its type. Shows a mark when the image does not load. */
export function FileThumb({ item }: { item: SdUploadFileItem }) {
  const address = useFileUrl(item.file, item.url);
  const [broken, setBroken] = useState<string>();
  if (!item.isImage || !address || !sdIsSafeResourceUrl(address))
    return <FileIcon extension={item.extension} />;
  if (broken === address) return <GlyphImageOff />;
  return <img src={address} alt="" draggable={false} onError={() => setBroken(address)} />;
}
