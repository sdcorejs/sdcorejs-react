// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import { SdCard, SdCardGroup } from '../../../../../../components/card/index.js';
import { useSdPageList } from '../../../../../layout/index.js';
import type { CustomerCounts, CustomerSegment } from '../services/customer.model.js';

const CARDS: readonly { readonly key: 'all' | CustomerSegment; readonly label: string }[] = [
  { key: 'all', label: 'Tất cả khách hàng' },
  { key: 'individual', label: 'Cá nhân' },
  { key: 'business', label: 'Doanh nghiệp' },
  { key: 'vip', label: 'Khách VIP' },
];

export interface SummaryCardsProps {
  /** Null while they load. */
  counts: CustomerCounts | null;
  /** The group that filters the list. Null shows all customers. */
  segment: CustomerSegment | null;
  onSegmentChange: (segment: CustomerSegment | null) => void;
}

/**
 * The groups of customers above the list. Each card is a number and a filter. In a low window `SdPageList` makes the cards
 * small, and they stand in a row.
 */
export function SummaryCards({ counts, segment, onSegmentChange }: SummaryCardsProps) {
  const compact = useSdPageList()?.compact;
  return (
    <div className="sd-pattern-cards" data-compact={compact || undefined}>
      <SdCardGroup
        autoId="customer-segments"
        ariaLabel="Nhóm khách hàng"
        model={segment ?? 'all'}
        // A second click on the chosen card, and the first card, take the filter away.
        onModelChange={(key) =>
          onSegmentChange(key === null || key === 'all' ? null : (key as CustomerSegment))
        }
      >
        {CARDS.map(({ key, label }) => (
          <SdCard
            key={key}
            value={key}
            autoId={'customer-segment-' + key}
            loading={!counts}
            content={{ layout: 'stat', data: { label, value: counts?.[key] ?? null } }}
          />
        ))}
      </SdCardGroup>
    </div>
  );
}
