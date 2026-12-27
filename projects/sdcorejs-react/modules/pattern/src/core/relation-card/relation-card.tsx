// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/core/relation-card), MIT.
import type { ReactNode } from 'react';
import type { Color } from '@sdcorejs/utils/models';
import { SdBadge } from '../../../../../components/badge/index.js';
import { SdDataState } from '../../../../../components/data-state/index.js';
import { SdIcon } from '../../../../icon/index.js';
import { SdSection } from '../../../../../components/section/index.js';
import { SdHref } from '../../../../../directives/index.js';

export interface RelationCardProps {
  title: string;
  /** How many records there are. */
  total?: number | null;
  /** Text of the badge instead of the number. */
  totalLabel?: string | null;
  totalColor?: Color;
  state: 'loading' | 'error' | 'ready';
  empty?: boolean;
  emptyText: string;
  /** Address of all records. */
  more?: string | null;
  autoId: string;
  sectionId?: string;
  onRetry: () => void;
  children?: ReactNode;
}

/** One relation of a record. It loads and fails for itself, so the rest of the page stays usable. */
export function RelationCard({
  title,
  total = null,
  totalLabel,
  totalColor = 'primary',
  state,
  empty = false,
  emptyText,
  more,
  autoId,
  sectionId,
  onRetry,
  children,
}: RelationCardProps) {
  const count = totalLabel ?? total;
  return (
    <div className="sd-pattern-relation" data-autoid={autoId} aria-busy={state === 'loading'}>
      <SdSection
        id={sectionId}
        title={title}
        dividers="header"
        headerRight={
          <>
            {state === 'ready' && count !== null && <SdBadge type="round" color={totalColor} title={count} />}
            {state === 'ready' && total !== 0 && more && (
              <SdHref
                className="sd-pattern-relation__more"
                url={more}
                aria-label={'Xem tất cả: ' + title}
                data-autoid={autoId + '-more'}
              >
                Xem tất cả <SdIcon name="chevron_right" />
              </SdHref>
            )}
          </>
        }
      >
        {state === 'loading' && <SdDataState compact state="loading" />}
        {state === 'error' && (
          <SdDataState
            compact
            state="error"
            retryable
            title={'Không tải được ' + title.toLowerCase()}
            message="Các phần khác của hồ sơ vẫn dùng được."
            retryLabel="Thử lại"
            onRetry={onRetry}
          />
        )}
        {state === 'ready' &&
          (empty ? <div className="sd-pattern-relation__empty">{emptyText}</div> : children)}
      </SdSection>
    </div>
  );
}
