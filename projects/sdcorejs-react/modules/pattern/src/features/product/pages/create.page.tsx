// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/product), MIT.
import { SdButton } from '../../../../../../components/button/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { SdPageForm } from '../../../../../layout/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { GeneralInformationForm } from '../components/general-information-form.js';
import type { ProductSaveReq } from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

const EMPTY: ProductSaveReq = { code: '', name: '', unit: 'Cái', price: 0, status: 'active' };

export default function CreatePage() {
  const products = useApiService(ProductService);
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const list = href(['product']);
  const record = useRecordForm({
    id: 'product-create',
    initial: EMPTY,
    save: (value) => products.create(value),
    onSaved(product) {
      notify.success(`Đã tạo sản phẩm ${product.code}.`);
      // Back on the page of the product leads to the list, not to the form again.
      go(href(['product', product.id, 'detail']), { replace: true });
    },
  });
  const { host, saving, submit } = record;
  return (
    <SdPageForm
      title="Tạo mới sản phẩm"
      backLink={list}
      headerRight={
        <div className="sd-pattern-actions">
          <SdButton title="Huỷ" type="outline" autoId="product-cancel" onClick={() => go(list)} />
          <SdButton
            title="Tạo sản phẩm"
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
        <GeneralInformationForm record={record} />
      </div>
    </SdPageForm>
  );
}
