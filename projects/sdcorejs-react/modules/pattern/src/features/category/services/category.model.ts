// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/category/services/category.model), MIT.
import type { SdBadgeData } from '../../../../../../components/badge/index.js';

export type CategoryStatus = 'active' | 'inactive';

export const CATEGORY_STATUS_OPTIONS = [
  { id: 'active', name: 'Đang dùng', color: 'success' },
  { id: 'inactive', name: 'Ngừng dùng', color: 'secondary' },
] satisfies { id: CategoryStatus; name: string; color: SdBadgeData['color'] }[];

/** Categories have at most three levels. */
export const CATEGORY_MAX_LEVEL = 3;

export interface CategoryDto {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly parentId: string | null;
  readonly status: CategoryStatus;
}

/** A node of the tree for the table. */
export interface CategoryNodeDto extends CategoryDto {
  /** 1 is the top level. */
  readonly level: number;
  readonly productCount: number;
  readonly children: readonly CategoryNodeDto[];
}

export interface CategorySaveReq {
  readonly code: string;
  readonly name: string;
  readonly parentId: string | null;
  readonly status: CategoryStatus;
}

export function categoryStatusBadge(status: CategoryStatus): SdBadgeData {
  const option = CATEGORY_STATUS_OPTIONS.find((item) => item.id === status);
  return { type: 'round', title: option?.name ?? status, color: option?.color };
}
