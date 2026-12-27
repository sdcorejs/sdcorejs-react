// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/product), MIT.
import { useMemo, useRef, type ReactNode } from 'react';
import { SdButton, SdButtonItem } from '../../../../../../components/button/index.js';
import { SdTable, type SdTableOption, type SdTableRef } from '../../../../../../components/table/index.js';
import { SdHref } from '../../../../../../directives/index.js';
import { SdPageList } from '../../../../../layout/index.js';
import { SdPermission, useSdPermission } from '../../../../../permission/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { ReloadAfterChanges } from '../../../services/record-changes.js';
import {
  PRODUCT_STATUS_OPTIONS,
  productStatusBadge,
  type ProductDto,
  type ProductStatus,
} from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

/** `child` is the page of a product, or the one that creates it. */
export default function ListPage({ child }: { child: ReactNode }) {
  const products = useApiService(ProductService);
  const { hasPermission } = useSdPermission();
  const { href, go } = usePatternRouter();
  const table = useRef<SdTableRef<ProductDto>>(null);
  const canOpenDetail = hasPermission('PATTERN_PRODUCT_R_DETAIL');

  const option = useMemo<SdTableOption<ProductDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items: (_, req) => products.list(req),
      sort: { enable: true },
      filter: {
        search: { containFields: ['code', 'name'], placeholder: 'Tìm theo mã hoặc tên sản phẩm' },
      },
      columns: [
        {
          field: 'code',
          title: 'Mã sản phẩm',
          type: 'string',
          width: '160px',
          sortable: true,
          cell: {
            templateRef: ({ item }) =>
              canOpenDetail ? (
                <SdHref url={href(['product', item.id, 'detail'])}>{item.code}</SdHref>
              ) : (
                item.code
              ),
          },
        },
        { field: 'name', title: 'Tên sản phẩm', type: 'string', minWidth: '240px', sortable: true },
        { field: 'unit', title: 'Đơn vị tính', type: 'string', width: '140px' },
        { field: 'price', title: 'Giá bán (₫)', type: 'number', width: '150px', sortable: true },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          width: '180px',
          option: { items: PRODUCT_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => productStatusBadge(status as ProductStatus),
        },
      ],
    }),
    [products, href, canOpenDetail],
  );

  return (
    <SdPageList
      title="Sản phẩm"
      description="Danh mục sản phẩm đang kinh doanh."
      child={child}
      headerRight={
        <div className="sd-pattern-actions">
          <SdPermission permission="PATTERN_PRODUCT_R_MENU">
            <SdButton title="Nhập/Xuất" suffixIcon="expand_more" type="outline" autoId="product-data-menu">
              {hasPermission('PATTERN_PRODUCT_C_IMPORT') && (
                <SdButtonItem prefixIcon="upload" onClick={() => go(href(['import']))}>
                  Nhập dữ liệu
                </SdButtonItem>
              )}
              {hasPermission('PATTERN_PRODUCT_R_EXPORT') && (
                <SdButtonItem prefixIcon="download" onClick={() => void table.current?.exportExcel()}>
                  Xuất dữ liệu
                </SdButtonItem>
              )}
            </SdButton>
          </SdPermission>
          <SdPermission permission="PATTERN_PRODUCT_C_CREATE">
            <SdButton
              title="Tạo mới"
              prefixIcon="add"
              type="fill"
              color="primary"
              autoId="product-create"
              onClick={() => go(href(['product', 'create']))}
            />
          </SdPermission>
        </div>
      }
    >
      <ReloadAfterChanges changes={products.changes} table={table} />
      <SdTable ref={table} autoId="product-list" option={option} />
    </SdPageList>
  );
}
