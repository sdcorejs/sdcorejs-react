// Adapted from SDCoreJS Angular v19 at 085d4788d (components/preview/src/preview-video), MIT.
import { useEffect, useState } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { SdUtilities, sdIsSafeResourceUrl } from '../../../utilities/extensions/index.js';
import { SdButton } from '../../button/index.js';
import { useMediaSource } from './media.js';

export type SdPreviewVideoStatus = 'empty' | 'loading' | 'ready' | 'error';

export interface SdPreviewVideoProps {
  /** An address or a file. */
  source?: string | Blob | null;
  /** The image before the video plays. */
  poster?: string | null;
  /** Names the video and the file that is saved. */
  fileName?: string | null;
  downloadable?: boolean;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  onDownload?: (event: { fileName: string }) => void;
  /** Without an error of the browser when the address is not safe. */
  onLoadError?: (error: MediaError | null) => void;
}

const safe = (url: string) => sdIsSafeResourceUrl(url);

/** Plays a video with the controls of the browser. It does not start on its own. */
export function SdPreviewVideo({
  source,
  poster,
  fileName,
  downloadable = true,
  autoId,
  onDownload,
  onLoadError,
}: SdPreviewVideoProps) {
  const { t } = useSdI18n();
  const given = typeof source === 'string' ? source.trim() : source;
  const refused = typeof given === 'string' && !!given && !safe(given);
  const playable = given && !refused ? given : null;
  const video = useMediaSource<HTMLVideoElement>(playable);
  const [state, setState] = useState<{ of: unknown; status: 'ready' | 'error'; unsupported?: boolean }>();
  const status: SdPreviewVideoStatus = refused
    ? 'error'
    : !playable
      ? 'empty'
      : state?.of === playable
        ? state.status
        : 'loading';
  const id = autoId ? 'components-preview-video-' + autoId : undefined;
  const part = (name: string) => (autoId ? 'preview-video-' + autoId + '-' + name : undefined);
  useEffect(() => {
    if (refused) onLoadError?.(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each address
  }, [given, refused]);
  return (
    <div className="sd-preview-video" data-status={status} data-autoid={id}>
      <div className="sd-preview-video__stage">
        {playable && (
          // The application gives the video as it is. It has no captions to offer.
          <video
            ref={video}
            poster={poster && safe(poster) ? poster : undefined}
            aria-label={fileName || undefined}
            data-autoid={id && id + '-video'}
            hidden={status === 'error'}
            controls
            preload="metadata"
            playsInline
            onLoadedData={() => setState({ of: playable, status: 'ready' })}
            onError={(event) => {
              const { error } = event.currentTarget;
              setState({
                of: playable,
                status: 'error',
                unsupported: error?.code === 4 /* MEDIA_ERR_SRC_NOT_SUPPORTED */,
              });
              onLoadError?.(error);
            }}
          />
        )}
        {status === 'empty' && (
          <div className="sd-preview-video__empty">{t('core.component.preview-video.empty')}</div>
        )}
        {status === 'error' && (
          <div className="sd-preview-video__error" role="alert">
            <div>
              {t(
                state?.unsupported && !refused
                  ? 'core.component.preview-video.unsupported'
                  : 'core.component.preview-video.error',
              )}
            </div>
            {playable && (
              <SdButton
                type="outline"
                size="sm"
                prefixIcon="refresh-cw"
                autoId={part('retry')}
                title={t('core.component.preview-video.retry')}
                onClick={() => {
                  setState(undefined);
                  video.current?.load();
                }}
              />
            )}
          </div>
        )}
      </div>
      {downloadable && playable && (
        <SdButton
          type="text"
          size="sm"
          prefixIcon="download"
          autoId={part('download')}
          title={t('core.component.preview-video.download')}
          onClick={() => {
            const name = fileName || (playable instanceof File ? playable.name : 'video');
            if (typeof playable === 'string') SdUtilities.download(playable, name);
            else SdUtilities.downloadBlob(playable, name);
            onDownload?.({ fileName: name });
          }}
        />
      )}
    </div>
  );
}
