// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/product), MIT.
import { SdButton } from '../../../../../../components/button/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { SdPageForm } from '../../../../../layout/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { GeneralInformationForm } from '../components/general-information-form.js';
import type { ProductDto, ProductSaveReq } from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

const saveReq = ({ code, name, unit, price, status }: ProductDto): ProductSaveReq => ({
  code,
  name,
  unit,
  price,
  status,
});

export default function UpdatePage({ product }: { product: ProductDto }) {
  const products = useApiService(ProductService);
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const detail = href(['product', product.id, 'detail']);
  const record = useRecordForm({
    id: 'product-update',
    initial: () => saveReq(product),
    save: (value) => products.update(product.id, value),
    onSaved() {
      notify.success('Đã cập nhật sản phẩm.');
      go(detail, { replace: true });
    },
  });
  const { host, saving, submit } = record;
  return (
    <SdPageForm
      title={'Cập nhật sản phẩm #' + product.code}
      backLink={detail}
      headerRight={
        <div className="sd-pattern-actions">
          <SdButton title="Huỷ" type="outline" autoId="product-cancel" onClick={() => go(detail)} />
          <SdButton
            title="Lưu"
            prefixIcon="save"
            type="fill"
            color="primary"
            autoId="product-save"
            loading={saving}
            onClick={() => void submit()}
          />
        </div>
      }
    >
      <div ref={host} className="sd-pattern-stack">
        <GeneralInformationForm record={record} editing />
      </div>
    </SdPageForm>
  );
}
