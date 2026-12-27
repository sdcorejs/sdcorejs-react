// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import { SdInform } from '../../../../../../components/inform/index.js';

/** The answer to an action on several orders. */
export interface OrderBulkSummary {
  /** What happened, for example "Đã xác nhận". */
  readonly done: string;
  readonly total: number;
  readonly failed: readonly { readonly id: string; readonly code: string; readonly message: string }[];
}

export interface BulkResultProps {
  result: OrderBulkSummary;
  /** Runs the action again for the orders that failed. */
  onRetry: () => void;
  onDismiss: () => void;
}

/** "Đã xác nhận 8/10. 2 đơn lỗi." with the reason for each order, and a button that tries those again. */
export function BulkResult({ result: { done, total, failed }, onRetry, onDismiss }: BulkResultProps) {
  const some = failed.length > 0;
  return (
    <SdInform
      autoId="order-bulk-result"
      color={some ? 'warning' : 'success'}
      title={`${done} ${total - failed.length}/${total}.` + (some ? ` ${failed.length} đơn lỗi.` : '')}
      description={failed.map(({ code, message }) => `${code}: ${message}`).join(' ') || undefined}
      actionLabel={some ? 'Thử lại phần lỗi' : undefined}
      closable
      live
      onAction={onRetry}
      onClosed={onDismiss}
    />
  );
}
