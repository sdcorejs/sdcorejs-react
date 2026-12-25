import type { ReactNode } from 'react';
import { useApiService } from '../../../core/pattern-runtime.js';
import { PatternRecord, RECORD_TIMEOUT, recordOf } from '../../../core/routing/pattern-record.js';
import type { ProductDto } from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

/** Reads the product of the address before its page opens. A failure (404, 403, no answer) takes the place of the page. */
export function ProductRecord({
  id,
  children,
}: {
  id: string;
  children: (product: ProductDto) => ReactNode;
}) {
  const products = useApiService(ProductService);
  return (
    <PatternRecord
      recordKey={id}
      load={(signal) => recordOf(id, products.detail(id, { signal, timeout: RECORD_TIMEOUT }))}
    >
      {children}
    </PatternRecord>
  );
}
