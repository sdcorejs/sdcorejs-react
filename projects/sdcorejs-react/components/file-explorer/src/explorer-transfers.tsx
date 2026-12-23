// Adapted from SDCoreJS Angular v19 at 085d4788d (components/file-explorer/src/components/transfer-panel), MIT.
import { useId } from 'react';
import { SdButton } from '../../button/index.js';
import {
  GlyphArrowUpDown,
  GlyphChevronDown,
  GlyphChevronUp,
  GlyphDownload,
  GlyphRefreshCw,
  GlyphTrash2,
  GlyphUpload,
  GlyphX,
} from '../../icon/src/lucide.js';
import { useTexts } from './explorer-actions.js';
import type { ExplorerStore } from './file-explorer-store.js';
import type { SdFileExplorerTransfer } from './file-explorer.types.js';
import { reasonOf } from './file-explorer.utils.js';
import { isActive } from './file-explorer-view.js';

interface TransfersProps<T> {
  store: ExplorerStore<T>;
  transfers: readonly SdFileExplorerTransfer[];
  folded: boolean;
  compact: boolean;
  autoId?: string;
}
const tones = {
  queued: 'quiet',
  preparing: 'active',
  transferring: 'active',
  done: 'success',
  error: 'error',
  cancelled: 'quiet',
};

/** Uploads and downloads with their progress, below the files. */
export function Transfers<T>({ store, transfers, folded, compact, autoId }: TransfersProps<T>) {
  const { text } = useTexts();
  const id = useId();
  const title = text('transfers.title', { count: transfers.length });
  const clear = text('transfers.clear');
  const statusOf = ({ status, percent, direction, handedOff }: SdFileExplorerTransfer) => {
    if (status === 'transferring')
      return percent === undefined
        ? text('transfers.status.' + (direction === 'upload' ? 'uploading' : 'downloading'))
        : percent + '%';
    return text('transfers.status.' + (handedOff ? 'handed-off' : status));
  };
  return (
    <section className="sd-file-explorer__transfers" aria-labelledby={id + 'title'} data-autoid={autoId}>
      <div className="sd-file-explorer__transfers-head">
        <GlyphArrowUpDown aria-hidden="true" />
        <div role="heading" aria-level={3} id={id + 'title'} title={title}>
          {title}
        </div>
        {transfers.some((transfer) => !isActive(transfer)) && (
          <SdButton
            type="text"
            color="primary"
            size="sm"
            title={compact ? undefined : clear}
            tooltip={compact ? clear : undefined}
            prefixIcon={compact ? <GlyphTrash2 /> : undefined}
            autoId={autoId && autoId + '-clear'}
            onClick={store.clearTransfers}
          />
        )}
        <button
          type="button"
          className="sd-file-explorer__icon-button"
          aria-expanded={!folded}
          aria-controls={id + 'list'}
          aria-label={text(folded ? 'transfers.expand' : 'transfers.collapse')}
          data-autoid={autoId && autoId + '-toggle'}
          onClick={() => store.foldTransfers(!folded)}
        >
          {folded ? <GlyphChevronUp /> : <GlyphChevronDown />}
        </button>
      </div>
      <ul
        id={id + 'list'}
        className="sd-file-explorer__transfer-list"
        hidden={folded}
        aria-label={text('transfers.list')}
      >
        {transfers.map((transfer) => {
          const { name, direction, status, percent, error } = transfer;
          const label = statusOf(transfer);
          const reason = status === 'error' ? reasonOf(error) : '';
          const running = isActive(transfer);
          const moving = running && status !== 'queued' && percent === undefined;
          // An upload that failed without a percentage fills the bar in red. One that never began leaves it empty.
          const full = status === 'done' || status === 'error' ? 100 : 0;
          const part = status === 'done' ? 100 : (percent ?? full);
          const cardId = autoId && autoId.replace(/s$/, '') + '-' + transfer.id;
          const action = (key: 'cancel' | 'retry' | 'dismiss', run: (id: string) => void) => (
            <SdButton
              type="text"
              size="sm"
              prefixIcon={key === 'retry' ? <GlyphRefreshCw /> : <GlyphX />}
              tooltip={text('transfers.' + key, { name })}
              autoId={cardId && cardId + '-' + key}
              onClick={() => run(transfer.id)}
            />
          );
          return (
            <li
              key={transfer.id}
              className="sd-file-explorer__transfer"
              data-tone={tones[status]}
              data-autoid={cardId}
            >
              <div className="sd-file-explorer__transfer-row">
                <span
                  className="sd-file-explorer__direction"
                  role="img"
                  aria-label={text('transfers.direction.' + direction)}
                >
                  {direction === 'upload' ? <GlyphUpload /> : <GlyphDownload />}
                </span>
                <span className="sd-file-explorer__name" title={name}>
                  {name}
                </span>
                <span className="sd-file-explorer__transfer-status">{label}</span>
                {running && action('cancel', store.cancelTransfer)}
                {(status === 'error' || status === 'cancelled') && action('retry', store.retryTransfer)}
                {!running && action('dismiss', store.dismissTransfer)}
              </div>
              <div
                className="sd-file-explorer__bar"
                role="progressbar"
                aria-label={name + ': ' + label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={status === 'done' ? 100 : percent}
                data-moving={moving || undefined}
              >
                <span style={{ width: moving ? undefined : part + '%' }} />
              </div>
              {reason && (
                <div className="sd-file-explorer__reason" title={reason}>
                  {reason}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
