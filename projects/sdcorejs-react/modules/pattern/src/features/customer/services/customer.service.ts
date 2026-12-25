// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import type { Filter, PagingReq, PagingRes } from '@sdcorejs/utils/models';
import { BaseApiService } from '../../../services/base-api.service.js';
import { RecordCache } from '../../../services/record-cache.js';
import { RecordChanges } from '../../../services/record-changes.js';
import type {
  CustomerActivityDto,
  CustomerCounts,
  CustomerDebtDto,
  CustomerDocumentDto,
  CustomerDto,
  CustomerListReq,
  CustomerListRes,
  CustomerOrderDto,
  CustomerSaveReq,
  CustomerSummaryDto,
} from './customer.model.js';

interface ReadOption {
  signal?: AbortSignal;
  timeout?: number;
}
/** The first records, or a page of a table. */
type RelationQuery<T> = number | PagingReq<T>;

export class CustomerService extends BaseApiService {
  /** Counts the saved and deleted records: the list reads again only after a change. */
  readonly changes = new RecordChanges();
  /** Records by ID for relations and for the chosen value of `CustomerSelect`. */
  readonly #details = new RecordCache((id: string) => this.detail(id));

  list(req: CustomerListReq): Promise<CustomerListRes> {
    return this.read<CustomerListRes>(this.apiUrl('customers'), { params: this.buildPagingReq(req) });
  }

  /** Customers by group for the score cards, with the same filters as the list. */
  counts(filters: readonly Filter<CustomerDto>[]): Promise<CustomerCounts> {
    return this.read<CustomerCounts>(this.apiUrl('customers', 'counts'), {
      params: { filters: JSON.stringify(filters) },
    });
  }

  detail(id: string, option?: ReadOption): Promise<CustomerDto> {
    return this.read<CustomerDto>(this.apiUrl('customers', id), option);
  }

  /** `detail(id)`, kept for as long as the screens are open. */
  cachedDetail(id: string): Promise<CustomerDto> {
    return this.#details.get(id);
  }

  async create(req: CustomerSaveReq): Promise<CustomerDto> {
    const customer = await this.api.post<CustomerDto>(this.apiUrl('customers'), req);
    this.changes.add();
    return customer;
  }

  async update(id: string, req: CustomerSaveReq): Promise<CustomerDto> {
    const customer = await this.api.put<CustomerDto>(this.apiUrl('customers', id), req);
    this.#changed(id);
    return customer;
  }

  async delete(id: string): Promise<void> {
    await this.api.delete(this.apiUrl('customers', id));
    this.#changed(id);
  }

  summary(id: string, option?: ReadOption): Promise<CustomerSummaryDto> {
    return this.read<CustomerSummaryDto>(this.apiUrl('customers', id, 'summary'), option);
  }

  orders(id: string, query?: RelationQuery<CustomerOrderDto>, option?: ReadOption) {
    return this.#relation(id, 'orders', query, option);
  }

  debts(id: string, query?: RelationQuery<CustomerDebtDto>, option?: ReadOption) {
    return this.#relation(id, 'debts', query, option);
  }

  documents(id: string, query?: RelationQuery<CustomerDocumentDto>, option?: ReadOption) {
    return this.#relation(id, 'documents', query, option);
  }

  activities(id: string, query?: RelationQuery<CustomerActivityDto>, option?: ReadOption) {
    return this.#relation(id, 'activities', query, option);
  }

  #relation<T>(
    id: string,
    relation: string,
    query: RelationQuery<T> = {},
    option?: ReadOption,
  ): Promise<PagingRes<T>> {
    const params = typeof query === 'number' ? { limit: query } : this.buildPagingReq(query);
    return this.read<PagingRes<T>>(this.apiUrl('customers', id, relation), { ...option, params });
  }

  #changed(id: string): void {
    this.#details.delete(id);
    this.changes.add();
  }
}
