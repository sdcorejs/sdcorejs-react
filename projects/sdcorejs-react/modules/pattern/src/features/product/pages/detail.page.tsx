// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/product), MIT.
import { SdButton } from '../../../../../../components/button/index.js';
import { SdSection } from '../../../../../../components/section/index.js';
import { SdView } from '../../../../../../components/view/index.js';
import { useSdFormat } from '../../../../../../pipes/index.js';
import { SdPageDetail } from '../../../../../layout/index.js';
import { SdPermission } from '../../../../../permission/index.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { productStatusBadge, type ProductDto } from '../services/product.model.js';

/** The product is read before the page opens: see `ProductRecord`. */
export default function DetailPage({ product }: { product: ProductDto }) {
  const { href, go } = usePatternRouter();
  const { number } = useSdFormat();
  const status = productStatusBadge(product.status);
  return (
    <SdPageDetail
      title={'Chi tiết sản phẩm #' + product.code}
      description={product.name}
      badges={[status]}
      backLink={href(['product'])}
      headerRight={
        <SdPermission permission="PATTERN_PRODUCT_U_UPDATE">
          <SdButton
            title="Cập nhật sản phẩm"
            prefixIcon="edit"
            type="fill"
            color="primary"
            autoId="product-update"
            onClick={() => go(href(['product', product.id, 'update']))}
          />
        </SdPermission>
      }
    >
      <div className="sd-pattern-stack">
        <SdSection title="Thông tin chung">
          <div className="sd-pattern-grid">
            <SdView label="Mã sản phẩm" display={product.code} />
            <SdView label="Tên sản phẩm" display={product.name} />
            <SdView label="Trạng thái" display={status.title} />
          </div>
        </SdSection>
        <SdSection title="Giá bán">
          <div className="sd-pattern-grid">
            <SdView label="Giá bán (₫)" display={number(product.price, 0)} />
            <SdView label="Đơn vị tính" display={product.unit} />
          </div>
        </SdSection>
      </div>
    </SdPageDetail>
  );
}
