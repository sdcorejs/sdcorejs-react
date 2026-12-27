// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/product/services/product.model), MIT.
import type { SdBadgeData } from '../../../../../../components/badge/index.js';
import type { PagingReq, PagingRes } from '@sdcorejs/utils/models';

export type ProductStatus = 'active' | 'inactive';

export const PRODUCT_STATUS_OPTIONS = [
  { id: 'active', name: 'Đang hoạt động', color: 'success' },
  { id: 'inactive', name: 'Ngừng hoạt động', color: 'secondary' },
] satisfies { id: ProductStatus; name: string; color: SdBadgeData['color'] }[];

export interface ProductDto {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly status: ProductStatus;
  /** Unit of measure. */
  readonly unit: string;
  /** Price (₫). */
  readonly price: number;
}

/** `pageNumber` starts at 0. */
export type ProductListReq = PagingReq<ProductDto>;
export type ProductListRes = PagingRes<ProductDto>;

export interface ProductSaveReq {
  readonly code: string;
  readonly name: string;
  readonly status: ProductStatus;
  readonly unit: string;
  /** Null while its field is empty. The form does not save then. */
  readonly price: number | null;
}

/** Badge next to the title of the detail. */
export function productStatusBadge(status: ProductStatus): SdBadgeData {
  const option = PRODUCT_STATUS_OPTIONS.find((item) => item.id === status);
  return { type: 'round', title: option?.name ?? status, color: option?.color };
}
