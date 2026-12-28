import { useState, useRef } from 'react';
import { SdButton, SdModal, SdSideDrawer, SdInput, type SdModalRef } from '@sdcorejs/react';
import { Reference, Playground, Toggle } from './ui';

function OverlayDemo({ drawer }: { drawer: boolean }) {
  const Overlay = drawer ? SdSideDrawer : SdModal;
  const name = drawer ? 'SdSideDrawer' : 'SdModal';
  const ref = useRef<SdModalRef>(null);
  const [block, prevent] = useState(false);
  const [value, setValue] = useState<string | null>(null);
  const [closed, count] = useState(0);
  const [guarded, warn] = useState(false);
  const code = `const [open, setOpen] = useState(false);${block ? '\nconst [warned, warn] = useState(false);' : ''}
<${name} open={open} onOpenChange={setOpen}
  title="Ghi chú" disableBackdropClose={false}${
    block
      ? `
  beforeClose={() => {
    if (warned) return true;
    warn(true);
    return false;
  }}`
      : ''
  }
  footer={<SdButton title="Xong" color="primary" type="fill" onClick={() => setOpen(false)} />}>
  <SdInput label="Nội dung" />
</${name}>`;
  return (
    <>
      <Playground
        code={code}
        onReset={() => {
          prevent(false);
          count(0);
          setValue(null);
        }}
        feedback={closed > 0 ? 'onClosed × ' + closed : ''}
        controls={<Toggle label="Chặn lần đóng đầu" value={block} set={prevent} />}
      >
        <SdButton
          type="fill"
          color="primary"
          title="Mở ghi chú"
          onClick={() => {
            warn(false);
            count(0);
            ref.current?.open();
          }}
        />
        <Overlay
          ref={ref}
          title="Ghi chú"
          disableBackdropClose={false}
          onClosed={() => count((c) => c + 1)}
          beforeClose={() => {
            if (block && !guarded) {
              warn(true);
              return false;
            }
            return true;
          }}
          width={drawer ? undefined : 'sm'}
          footer={<SdButton title="Xong" color="primary" type="fill" onClick={() => ref.current?.close()} />}
        >
          <SdInput label="Nội dung" model={value} onModelChange={setValue} />
          {guarded && <p role="alert">Đã giữ lại thay đổi. Đóng thêm lần nữa để thoát.</p>}
        </Overlay>
      </Playground>
      <Reference name={name} path={'components/' + (drawer ? 'side-drawer' : 'modal')}>
        <p className="note">
          Dùng ref để mở, yêu cầu đóng hoặc bỏ qua bước xác nhận sau khi lưu. Hàm <code>beforeClose</code> có
          thể trả về Promise. Các yêu cầu đồng thời dùng chung một kết quả.
        </p>
      </Reference>
    </>
  );
}
export function ModalDemo() {
  return <OverlayDemo drawer={false} />;
}
export function DrawerDemo() {
  return <OverlayDemo drawer />;
}
