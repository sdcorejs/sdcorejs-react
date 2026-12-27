// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/product), MIT.
import { useMemo } from 'react';
import type { Filter, Size } from '@sdcorejs/utils/models';
import type { SdForm, SdSearch } from '../../../../../../forms/models/index.js';
import { SdSelect } from '../../../../../../forms/select/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import type { ProductDto } from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

export interface ProductSelectProps {
  form?: SdForm;
  name?: string;
  label?: string;
  'aria-label'?: string;
  required?: boolean;
  size?: Size;
  hideInlineError?: boolean;
  /** Error of the API for this field, for example `lines.0.productId`. */
  inlineError?: string;
  autoId?: string;
  model: string | null | undefined;
  onModelChange: (id: string | null) => void;
}

/** Products the user can choose, and the chosen ones by ID. */
function productSearch(products: ProductService): SdSearch<ProductDto> {
  return async (req) => {
    if (req.type === 'VALUE') {
      const ids = [req.value].flat().filter((id): id is string => typeof id === 'string' && !!id);
      return Promise.all(ids.map((id) => products.cachedDetail(id)));
    }
    const { searchText } = req;
    const filters: Filter<ProductDto>[] = [{ field: 'status', operator: 'EQUAL', data: 'active' }];
    if (searchText)
      filters.push({
        operator: 'OR',
        data: [
          { field: 'name', operator: 'CONTAIN', data: searchText },
          { field: 'code', operator: 'CONTAIN', data: searchText },
        ],
      });
    return (await products.list({ pageNumber: 0, pageSize: 20, filters })).items;
  };
}

/**
 * Chooses a product on another screen, for example on a line of an order. Only active products can be chosen. The chosen
 * value is read by ID, so a product that is no longer active still shows. Each choice has two lines: name, code and unit.
 */
export function ProductSelect({ name = 'productId', label = 'Sản phẩm', ...props }: ProductSelectProps) {
  const products = useApiService(ProductService);
  const search = useMemo(() => productSearch(products), [products]);
  return (
    <SdSelect
      {...props}
      name={name}
      label={label}
      items={search}
      valueField="id"
      displayField="name"
      onModelChange={(id) => props.onModelChange(id as string | null)}
      renderItem={(item) => (
        <div className="sd-pattern-two-lines">
          <span>{item.name}</span>
          <small>
            {[item.code, item.unit, ...(item.status === 'inactive' ? ['Ngừng hoạt động'] : [])].join(' · ')}
          </small>
        </div>
      )}
    />
  );
}
