// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { SdCard, SdCardGroup } from '../../../../../../components/card/index.js';
import { useSdPageList } from '../../../../../layout/index.js';
import type { OrderCounts, OrderStatus } from '../services/order.model.js';

const CARDS = [
  { key: 'all', label: 'Tổng đơn' },
  { key: 'pending', label: 'Chờ xác nhận' },
  { key: 'shipping', label: 'Đang giao' },
] as const;
type CardKey = (typeof CARDS)[number]['key'];

/** The tabs know more statuses than there are cards. For the others no card is chosen. */
const cardOf = (status: OrderStatus | null): CardKey | null =>
  CARDS.find(({ key }) => key === (status ?? 'all'))?.key ?? null;

export interface SummaryCardsProps {
  /** Null while they load. */
  counts: OrderCounts | null;
  /** The status that filters the list. Null shows all orders. */
  status: OrderStatus | null;
  onStatusChange: (status: OrderStatus | null) => void;
}

/**
 * Numbers above the list of orders. The first three filter by status, together with the tabs. The last one is only to
 * read. In a low window `SdPageList` makes the cards small.
 */
export function SummaryCards({ counts, status, onStatusChange }: SummaryCardsProps) {
  const compact = useSdPageList()?.compact;
  return (
    <div className="sd-pattern-cards" data-compact={compact || undefined}>
      <SdCardGroup
        autoId="order-summary"
        ariaLabel="Tóm tắt đơn hàng"
        model={cardOf(status)}
        // A second click on the chosen card, and the first card, take the filter away.
        onModelChange={(key) => onStatusChange(key === null || key === 'all' ? null : (key as OrderStatus))}
      >
        {CARDS.map(({ key, label }) => (
          <SdCard
            key={key}
            value={key}
            autoId={'order-summary-' + key}
            loading={!counts}
            content={{ layout: 'stat', data: { label, value: counts?.[key] ?? null } }}
          />
        ))}
        <SdCard
          behavior="static"
          autoId="order-summary-revenue"
          loading={!counts}
          content={{
            layout: 'stat',
            data: { label: 'Doanh thu hoàn tất', value: counts?.revenue ?? null, format: 'compact' },
          }}
        />
      </SdCardGroup>
    </div>
  );
}
