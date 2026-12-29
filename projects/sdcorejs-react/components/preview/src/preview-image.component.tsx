// Adapted from SDCoreJS Angular v19 at 085d4788d (components/preview/src/preview-image), MIT.
import { useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { SdUtilities, sdIsSafeResourceUrl } from '../../../utilities/extensions/index.js';
import {
  GlyphChevronLeft,
  GlyphChevronRight,
  GlyphDownload,
  GlyphImage,
  GlyphImageOff,
  GlyphLoading,
  GlyphMaximize2,
  GlyphMinimize2,
  GlyphRefreshCw,
  GlyphRotateCw,
  GlyphScan,
  GlyphZoomIn,
  GlyphZoomOut,
} from '../../icon/src/lucide.js';
import { formatSize, Picture, useFullscreen } from './media.js';
import { useImageView } from './use-image-view.js';
import type { NormalizedImage, PreviewItem, SdPreviewImageProps } from './preview-image.types.js';

let files = 0;
const fileIds = new WeakMap<File, number>();
function idOf(source: string | File) {
  if (typeof source === 'string') return source;
  if (!fileIds.has(source)) fileIds.set(source, ++files);
  return 'file:' + fileIds.get(source);
}
const nameOf = (url: string) => {
  const path = url.startsWith('data:') ? '' : url.split(/[?#]/)[0]!;
  const last = path.slice(path.lastIndexOf('/') + 1);
  try {
    return decodeURIComponent(last) || 'image';
  } catch {
    return last || 'image';
  }
};
function normalize(items: readonly PreviewItem[] | null | undefined): NormalizedImage[] {
  const seen = new Map<string, number>();
  return (items ?? []).flatMap((item) => {
    const given = typeof item === 'string' ? { url: item } : item instanceof File ? { file: item } : item;
    // A file needs no network.
    const source = given?.file ?? given?.url;
    if (!source || (source instanceof File && !source.type.startsWith('image/'))) return [];
    const key = idOf(source);
    const copy = seen.get(key) ?? 0;
    seen.set(key, copy + 1);
    const { name, caption, alt } = given as { name?: string; caption?: string; alt?: string };
    return {
      id: copy ? key + '#' + copy : key,
      source,
      name: name || (source instanceof File ? source.name : nameOf(source)),
      size: source instanceof File ? source.size : 0,
      caption,
      alt,
    };
  });
}
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Shows images, one at a time. It fills its place, so the place needs a height. */
export function SdPreviewImage({
  ref,
  autoId,
  items,
  startIndex = 0,
  title,
  thumbnailPosition = 'bottom',
  showToolbar = true,
  downloadable = true,
  zoomable = true,
  loop = true,
  theme = 'dark',
  autoFocus = false,
  onActiveIndexChange,
  onDownload,
  onImageError,
}: SdPreviewImageProps) {
  const { t } = useSdI18n();
  const images = normalize(items);
  const list = images.map(({ id }) => id).join('\n');
  const first = clamp(Math.trunc(startIndex) || 0, 0, Math.max(0, images.length - 1));
  const [shown, setShown] = useState({ list, index: first });
  const [states, setStates] = useState<Record<string, 'ready' | 'error'>>({});
  const [attempts, setAttempts] = useState<Record<string, number>>({});
  const index = shown.list === list ? shown.index : first;
  const image = images[index];
  const host = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const view = useImageView({ stage, zoomable, active: !!image, onSwipe: move });
  // A new list starts again. The same images in a new array do not.
  if (shown.list !== list) {
    setShown({ list, index: first });
    view.reset();
  }
  const fullscreen = useFullscreen(host);
  const id = autoId ? 'components-preview-image-' + autoId : undefined;
  const part = (name: string) => id && id + '-' + name;

  useEffect(() => {
    if (autoFocus) host.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only at the start
  }, []);

  function show(next: number) {
    if (next === index || !images[next]) return;
    setShown({ list, index: next });
    view.reset();
    onActiveIndexChange?.(next);
  }
  function move(direction: 1 | -1) {
    const next = index + direction;
    if (images.length > 1) show(loop ? (next + images.length) % images.length : next);
  }
  function download() {
    if (!downloadable || !image || states[image.id] === 'error') return;
    if (typeof image.source === 'string' && !sdIsSafeResourceUrl(image.source)) return;
    SdUtilities.download(image.source, image.name);
    onDownload?.({ index, item: image });
  }
  function retry() {
    if (!image) return;
    setStates((old) => Object.fromEntries(Object.entries(old).filter(([id]) => id !== image.id)));
    setAttempts((old) => ({ ...old, [image.id]: (old[image.id] ?? 0) + 1 }));
  }
  const settle = (item: NormalizedImage, state: 'ready' | 'error') => {
    if (states[item.id] === state) return;
    setStates((old) => ({ ...old, [item.id]: state }));
    if (state === 'error') onImageError?.({ index: images.indexOf(item), reason: 'render-failed' });
  };
  useImperativeHandle(ref, () => ({
    goTo: show,
    updateCurrentImage: move,
    zoomIn: view.zoomIn,
    zoomOut: view.zoomOut,
    fitToScreen: view.reset,
    rotate: view.rotate,
    downloadCurrent: download,
    toggleFullscreen: () => fullscreen.toggle?.(),
    retryActive: retry,
    focus: () => host.current?.focus(),
  }));

  // Keep the small image of the one on show in view.
  useEffect(() => {
    const thumb = strip.current?.children[index];
    if (!(thumb instanceof HTMLElement) || !strip.current) return;
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = thumb;
    const { clientWidth, clientHeight } = strip.current;
    strip.current.scrollTo?.({
      left: offsetLeft - (clientWidth - offsetWidth) / 2,
      top: offsetTop - (clientHeight - offsetHeight) / 2,
      behavior: 'smooth',
    });
  }, [index, list]);

  const keys: Record<string, (() => void) | false> = {
    ArrowLeft: () => move(-1),
    ArrowRight: () => move(1),
    '+': zoomable && view.zoomIn,
    '=': zoomable && view.zoomIn,
    '-': zoomable && view.zoomOut,
    '0': view.reset,
    r: () => view.rotate('right'),
    R: () => view.rotate('left'),
    f: fullscreen.toggle ?? false,
    d: downloadable && download,
  };
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    // Ctrl+R and the like belong to the browser.
    if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented || !image) return;
    const run = keys[event.key];
    if (!run) return;
    event.preventDefault();
    run();
  }

  const button = (name: string, label: string, icon: ReactNode, onClick: () => void, text?: string) => (
    <button
      type="button"
      className="sd-preview-image__button"
      aria-label={label}
      title={label}
      data-autoid={part(name)}
      onClick={onClick}
    >
      {icon}
      {text && <span className="sd-preview-image__button-text">{text}</span>}
    </button>
  );
  const several = images.length > 1;
  const state = image && states[image.id];
  const loading = (
    <span className="sd-preview-image__status" role="status">
      <GlyphLoading />
      {t('core.component.preview-image.loading')}
    </span>
  );
  const picker = (item: NormalizedImage, at: number) => ({
    type: 'button' as const,
    'aria-current': at === index ? ('true' as const) : undefined,
    // The number is on the thumbnail, so the name has it too.
    'aria-label': at + 1 + '. ' + (item.alt || item.name),
    onClick: () => show(at),
  });
  return (
    // The keys of the viewer work wherever the focus is inside of it.
    <div
      ref={host}
      className="sd-preview-image"
      role="region"
      aria-label={title || t('core.component.preview-image.title')}
      tabIndex={0}
      data-theme={theme}
      data-thumbnails={several ? thumbnailPosition : 'none'}
      data-fullscreen={fullscreen.active || undefined}
      data-autoid={id}
      onKeyDown={onKeyDown}
    >
      {image ? (
        <div className="sd-preview-image__header">
          <GlyphImage />
          <div className="sd-preview-image__meta">
            <strong title={image.name}>{image.name}</strong>
            {image.size > 0 && <span>{formatSize(image.size)}</span>}
          </div>
          {several && (
            <span className="sd-preview-image__counter" aria-live="polite">
              {index + 1} / {images.length}
            </span>
          )}
        </div>
      ) : (
        title && (
          <div className="sd-preview-image__header">
            <strong>{title}</strong>
          </div>
        )
      )}
      <div className="sd-preview-image__body">
        <div className="sd-preview-image__main">
          <div
            ref={stage}
            className="sd-preview-image__stage"
            data-zoomed={view.zoom > 1 || undefined}
            {...view.gestures}
          >
            {!image ? (
              <span className="sd-preview-image__status" role="status">
                <GlyphImageOff className="sd-preview-image__mark" />
                <strong>{t('core.component.preview-image.no-image')}</strong>
                {t('core.component.preview-image.no-image-hint')}
              </span>
            ) : state === 'error' ? (
              <span className="sd-preview-image__status" role="status">
                <GlyphImageOff className="sd-preview-image__mark" />
                <strong>{t('core.component.preview-image.load-error')}</strong>
                {t('core.component.preview-image.load-error-hint')}
                <button
                  type="button"
                  className="sd-preview-image__retry"
                  data-autoid={part('retry')}
                  onClick={retry}
                >
                  <GlyphRefreshCw /> {t('core.component.preview-image.retry')}
                </button>
              </span>
            ) : (
              <>
                {!state && loading}
                <Picture
                  key={image.id + ':' + (attempts[image.id] ?? 0)}
                  source={image.source}
                  alt={image.alt || image.name}
                  className="sd-preview-image__picture"
                  data-loading={!state || undefined}
                  style={{ transform: view.transform }}
                  onLoad={() => settle(image, 'ready')}
                  onError={() => settle(image, 'error')}
                />
                {image.caption && <div className="sd-preview-image__caption">{image.caption}</div>}
              </>
            )}
            {several && (
              <>
                <button
                  type="button"
                  className="sd-preview-image__step"
                  data-step="prev"
                  disabled={!loop && index === 0}
                  aria-label={t('core.component.preview-image.prev')}
                  data-autoid={part('prev')}
                  onClick={() => move(-1)}
                >
                  <GlyphChevronLeft />
                </button>
                <button
                  type="button"
                  className="sd-preview-image__step"
                  data-step="next"
                  disabled={!loop && index === images.length - 1}
                  aria-label={t('core.component.preview-image.next')}
                  data-autoid={part('next')}
                  onClick={() => move(1)}
                >
                  <GlyphChevronRight />
                </button>
              </>
            )}
          </div>
          {image && (showToolbar || (several && thumbnailPosition === 'dots')) && (
            <div className="sd-preview-image__controls">
              {several && thumbnailPosition === 'dots' && (
                <div className="sd-preview-image__dots">
                  {images.map((item, at) => (
                    <button
                      key={item.id}
                      className="sd-preview-image__dot"
                      data-autoid={part('dot-' + at)}
                      {...picker(item, at)}
                    />
                  ))}
                </div>
              )}
              {showToolbar && (
                <div
                  className="sd-preview-image__toolbar"
                  role="toolbar"
                  aria-label={t('core.component.preview-image.title')}
                >
                  {zoomable && (
                    <>
                      {button(
                        'zoom-out',
                        t('core.component.preview-image.zoom-out'),
                        <GlyphZoomOut />,
                        view.zoomOut,
                      )}
                      <span className="sd-preview-image__zoom">{view.percent}%</span>
                      {button(
                        'zoom-in',
                        t('core.component.preview-image.zoom-in'),
                        <GlyphZoomIn />,
                        view.zoomIn,
                      )}
                      <span className="sd-preview-image__divider" />
                    </>
                  )}
                  {button(
                    'fit',
                    t('core.component.preview-image.fit'),
                    <GlyphScan />,
                    view.reset,
                    t('core.component.preview-image.fit'),
                  )}
                  {button('rotate', t('core.component.preview-image.rotate'), <GlyphRotateCw />, () =>
                    view.rotate('right'),
                  )}
                  {(downloadable || fullscreen.toggle) && <span className="sd-preview-image__divider" />}
                  {downloadable &&
                    button(
                      'download',
                      t('core.component.preview-image.download'),
                      <GlyphDownload />,
                      download,
                    )}
                  {fullscreen.toggle &&
                    button(
                      'fullscreen',
                      t('core.component.preview-image.fullscreen'),
                      fullscreen.active ? <GlyphMinimize2 /> : <GlyphMaximize2 />,
                      fullscreen.toggle,
                    )}
                </div>
              )}
            </div>
          )}
        </div>
        {several && thumbnailPosition !== 'none' && thumbnailPosition !== 'dots' && (
          <div ref={strip} className="sd-preview-image__thumbs">
            {images.map((item, at) => (
              <button
                key={item.id}
                className="sd-preview-image__thumb"
                data-autoid={part('thumb-' + at)}
                {...picker(item, at)}
              >
                {states[item.id] === 'error' ? (
                  <GlyphImageOff />
                ) : (
                  <Picture
                    key={attempts[item.id] ?? 0}
                    source={item.source}
                    alt=""
                    loading="lazy"
                    onError={() => settle(item, 'error')}
                  />
                )}
                <span aria-hidden="true">{at + 1}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
