import { useMemo, useState } from 'react';
import { SdButton, SdModal } from '@sdcorejs/react';
import { SdAutoidInspector } from '@sdcorejs/react/components/autoid-inspector';
import { SdInput } from '@sdcorejs/react/forms/input';
import { SdSelect } from '@sdcorejs/react/forms/select';
import { Playground, Reference, Toggle } from './ui';

const cities = [
  { id: 'HN', name: 'Hà Nội' },
  { id: 'DN', name: 'Đà Nẵng' },
];

function InspectorDemo() {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(false);
  const [city, setCity] = useState<string | null>('HN');
  const config = useMemo(() => ({ root: all ? null : root }), [all, root]);
  return (
    <Playground
      code={`<SdAutoidInspector disabled={import.meta.env.PROD} />`}
      onReset={() => {
        setAll(false);
        setOpen(false);
        setCity('HN');
      }}
      controls={
        <>
          <p>Bấm nút tròn ở góc phải dưới để mở bảng kiểm tra.</p>
          <Toggle label="Quét cả trang" value={all} set={setAll} />
        </>
      }
    >
      <div className="demo-stack" ref={setRoot}>
        <SdInput
          autoId="customer-name"
          label="Tên khách hàng"
          required
          maxlength={50}
          model="Công ty An Bình"
        />
        <SdInput autoId="customer-phone" label="Điện thoại" model="" />
        <SdInput autoId="customer-phone" label="Điện thoại phụ" model="" />
        <SdSelect
          autoId="customer-city"
          label="Thành phố"
          items={cities}
          valueField="id"
          displayField="name"
          model={city}
          onModelChange={(value) => setCity(value as string | null)}
        />
        <SdInput label="Ghi chú" model="Ô này thiếu autoId" />
        <div className="demo-row">
          <SdButton autoId="customer-save" title="Lưu" type="fill" color="primary" />
          <SdButton autoId="customer-address" title="Địa chỉ" onClick={() => setOpen(true)} />
        </div>
        <SdModal autoId="address" title="Địa chỉ giao hàng" width="sm" open={open} onOpenChange={setOpen}>
          <SdInput autoId="address-street" label="Số nhà, đường" model="" />
        </SdModal>
      </div>
      <SdAutoidInspector config={config} />
    </Playground>
  );
}
export function InspectorPage() {
  return (
    <>
      <InspectorDemo />
      <Reference name="SdAutoidInspector" path="components/autoid-inspector">
        <h2>Ghi chú</h2>
        <ul>
          <li>Công cụ cho lập trình viên và người kiểm thử. Tắt nó ở bản phát hành.</li>
          <li>
            Viền xanh là đủ, viền đỏ là trùng, nét đứt vàng là thiếu <code>autoId</code>.
          </li>
          <li>
            Bản xuất có giá trị của các ô, trừ mật khẩu. Hãy xem trước khi gửi cho người khác hay cho AI.
          </li>
        </ul>
      </Reference>
    </>
  );
}
