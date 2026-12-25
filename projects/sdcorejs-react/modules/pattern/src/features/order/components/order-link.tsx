import { SdHref } from '../../../../../../directives/index.js';
import { useSdPermission } from '../../../../../permission/index.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';

/** The code of an order. It opens the order for a user who may see orders. */
export function OrderLink({ id, code }: { id: string; code: string }) {
  const { hasPermission } = useSdPermission();
  const { href } = usePatternRouter();
  if (!hasPermission('PATTERN_ORDER_R_DETAIL')) return <span>{code}</span>;
  return (
    <SdHref className="sd-pattern-link" url={href(['order', id, 'detail'])}>
      {code}
    </SdHref>
  );
}
