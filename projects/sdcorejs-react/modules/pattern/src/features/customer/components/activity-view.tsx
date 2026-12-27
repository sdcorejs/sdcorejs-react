// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import { useMemo } from 'react';
import { SdDataState } from '../../../../../../components/data-state/index.js';
import { SdSection } from '../../../../../../components/section/index.js';
import { SdTimeline, type SdTimelineItem } from '../../../../../../components/timeline/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { useResource } from '../../../utils/use-resource.js';
import type { CustomerRelationProps } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';

/** The history of a customer in a timeline. */
export function ActivityView({ customerId, version = 0 }: CustomerRelationProps) {
  const customers = useApiService(CustomerService);
  const { state, value, reload } = useResource(`${customerId}:${version}`, (signal) =>
    customers.activities(customerId, undefined, { signal }),
  );
  const items = useMemo<SdTimelineItem[]>(
    () =>
      (value?.items ?? []).map(({ id, date, category, title }) => ({
        id,
        at: date,
        icon: 'history',
        source: category,
        content: { layout: 'event', data: { title } },
      })),
    [value],
  );
  const failed = state === 'error';
  return (
    <SdSection title="Hoạt động">
      <SdDataState
        state={state !== 'ready' ? state : items.length ? 'success' : 'empty'}
        compact
        retryable={failed}
        title={failed ? 'Không tải được hoạt động' : undefined}
        message={failed ? 'Các phần khác của hồ sơ vẫn dùng được.' : undefined}
        onRetry={reload}
      >
        <div className="sd-pattern-fields">
          <SdTimeline autoId="customer-activity" ariaLabel="Hoạt động của khách hàng" items={items} />
        </div>
      </SdDataState>
    </SdSection>
  );
}
