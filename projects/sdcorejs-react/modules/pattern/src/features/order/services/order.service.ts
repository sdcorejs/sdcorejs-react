// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/order), MIT.
import type { Filter } from '@sdcorejs/utils/models';
import { BaseApiService } from '../../../services/base-api.service.js';
import { RecordChanges } from '../../../services/record-changes.js';
import type {
  OrderAction,
  OrderActionReq,
  OrderBulkRes,
  OrderCounts,
  OrderDto,
  OrderListReq,
  OrderListRes,
  OrderSaveReq,
} from './order.model.js';

export class OrderService extends BaseApiService {
  /** Counts what was saved or got another status: the list reads again only after a change. */
  readonly changes = new RecordChanges();

  list(req: OrderListReq): Promise<OrderListRes> {
    return this.read<OrderListRes>(this.apiUrl('orders'), { params: this.buildPagingReq(req) });
  }

  /** Orders by status for the tabs and the score cards, with the same filters as the list. */
  counts(filters: readonly Filter<OrderDto>[]): Promise<OrderCounts> {
    return this.read<OrderCounts>(this.apiUrl('orders', 'counts'), {
      params: { filters: JSON.stringify(filters) },
    });
  }

  detail(id: string, option?: { signal?: AbortSignal; timeout?: number }): Promise<OrderDto> {
    return this.read<OrderDto>(this.apiUrl('orders', id), option);
  }

  create(req: OrderSaveReq): Promise<OrderDto> {
    return this.#change(this.api.post<OrderDto>(this.apiUrl('orders'), req));
  }

  update(id: string, req: OrderSaveReq): Promise<OrderDto> {
    return this.#change(this.api.put<OrderDto>(this.apiUrl('orders', id), req));
  }

  /** Runs an action on one order. The answer is the order with its new status. */
  act(action: OrderAction, { id, ...body }: OrderActionReq): Promise<OrderDto> {
    return this.#change(this.api.post<OrderDto>(this.apiUrl('orders', id, action), body));
  }

  /**
   * Runs an action on several orders. The API has no transaction for all of them: some can succeed while others fail. Read
   * `results`, a request that succeeds does not mean that every order did.
   */
  bulk(action: OrderAction, items: readonly OrderActionReq[]): Promise<OrderBulkRes> {
    return this.#change(this.api.post<OrderBulkRes>(this.apiUrl('orders', 'bulk', action), { items }));
  }

  async #change<T>(request: Promise<T>): Promise<T> {
    const answer = await request;
    this.changes.add();
    return answer;
  }
}
