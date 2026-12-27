// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/product), MIT.
import { BaseApiService } from '../../../services/base-api.service.js';
import { RecordCache } from '../../../services/record-cache.js';
import { RecordChanges } from '../../../services/record-changes.js';
import type { ProductDto, ProductListReq, ProductListRes, ProductSaveReq } from './product.model.js';

export class ProductService extends BaseApiService {
  /** Counts the saved records: the list reads again when the user comes back to it. */
  readonly changes = new RecordChanges();
  /** Records by ID for relations and for the chosen value of `ProductSelect`. */
  readonly #details = new RecordCache((id: string) => this.detail(id));

  list(req: ProductListReq): Promise<ProductListRes> {
    return this.read<ProductListRes>(this.apiUrl('products'), { params: this.buildPagingReq(req) });
  }

  detail(id: string, option?: { signal?: AbortSignal; timeout?: number }): Promise<ProductDto> {
    return this.read<ProductDto>(this.apiUrl('products', id), option);
  }

  /** `detail(id)`, kept for as long as the screens are open. */
  cachedDetail(id: string): Promise<ProductDto> {
    return this.#details.get(id);
  }

  async create(req: ProductSaveReq): Promise<ProductDto> {
    const product = await this.api.post<ProductDto>(this.apiUrl('products'), req);
    this.changes.add();
    return product;
  }

  async update(id: string, req: ProductSaveReq): Promise<ProductDto> {
    const product = await this.api.put<ProductDto>(this.apiUrl('products', id), req);
    this.#details.delete(id);
    this.changes.add();
    return product;
  }
}
