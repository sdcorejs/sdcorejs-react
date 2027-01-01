import { useMemo, useState } from 'react';
import {
  SdBadge,
  SdButton,
  SdInput,
  SdModal,
  SdServicesProvider,
  createSdUnsavedChangesCloseGuard,
  useSdConfirm,
  useSdNotify,
  useSdUnsavedChanges,
  useSdViewport,
  type SdNotifyPosition,
  type SdToastType,
  type SdUnsavedChangesConfirmationAdapter,
} from '@sdcorejs/react';
import { Choice, Playground, Snippet, Toggle } from './ui';

const types = ['success', 'info', 'warning', 'error'] as const;
const texts: Record<SdToastType, string> = {
  success: 'Đã lưu đơn hàng DH-1042',
  info: 'Chi nhánh Đà Nẵng vừa cập nhật tồn kho',
  warning: 'Còn 2 sản phẩm chưa có giá',
  error: 'Không kết nối được máy in',
};
const shapes = ['square', 'circle', 'none'] as const;
const edges = ['top', 'bottom'] as const;
const sides = ['left', 'center', 'right'] as const;

function Messages({
  position,
  move,
}: {
  position: SdNotifyPosition;
  move: (value: SdNotifyPosition) => void;
}) {
  const notify = useSdNotify();
  const [type, pick] = useState<SdToastType>('success');
  const [shape, form] = useState<(typeof shapes)[number]>('square');
  const [stay, keep] = useState(false);
  const duration = stay ? 0 : undefined;
  const [edge, side] = position.split('-') as [(typeof edges)[number], (typeof sides)[number]];
  return (
    <Playground
      code={`const notify = useSdNotify();

notify.${type}('${texts[type]}'${stay ? ', { duration: 0 }' : ''});
notify.error(['Thiếu số điện thoại', 'Thiếu địa chỉ giao'], { title: 'Chưa thể tạo đơn' });
notify.info('Tệp đã sẵn sàng', { actionLabel: 'Tải xuống', onAction: download });`}
      onReset={() => {
        notify.clearAll();
        pick('success');
        form('square');
        keep(false);
        move('top-right');
      }}
      controls={
        <>
          <Choice label="Loại" values={types} value={type} set={pick} />
          <Choice label="iconShape" values={shapes} value={shape} set={form} />
          <Choice label="Mép" values={edges} value={edge} set={(next) => move(`${next}-${side}`)} />
          <Choice label="Bên" values={sides} value={side} set={(next) => move(`${edge}-${next}`)} />
          <Toggle label="Giữ tới khi đóng" value={stay} set={keep} />
          <p className="note">Cảnh báo và lỗi chờ nửa giây để gộp những tin đến cùng lúc.</p>
        </>
      }
    >
      <div className="demo-row">
        <SdButton
          type="fill"
          color="primary"
          title="Hiện thông báo"
          onClick={() => notify[type](texts[type], { duration, iconShape: shape })}
        />
        <SdButton
          title="Nhiều lỗi cùng lúc"
          onClick={() =>
            notify.error(['Thiếu số điện thoại', 'Thiếu địa chỉ giao', 'Chưa chọn người nhận'], {
              title: 'Chưa thể tạo đơn',
              duration,
            })
          }
        />
        <SdButton
          title="Có thao tác"
          onClick={() =>
            notify.info('Báo cáo tháng 12 đã sẵn sàng', {
              title: 'Xuất báo cáo',
              actionLabel: 'Xem bản in',
              onAction: () => notify.success('Đã mở bản in'),
              duration,
            })
          }
        />
        <SdButton title="Xóa hết" onClick={() => notify.clearAll()} />
      </div>
    </Playground>
  );
}
const provider = `<SdCoreProvider configuration={core}>
  <SdServicesProvider configuration={services}>
    <App />
  </SdServicesProvider>
</SdCoreProvider>`;
const place = `const services = {
  // Dưới thanh tiêu đề cao 64px, và ở dưới cùng trên điện thoại.
  notify: { position: 'top-right', offset: { block: '72px' }, mobile: { position: 'bottom-center' } },
};`;
function Setup() {
  return (
    <>
      <h2>Cài đặt</h2>
      <p>Đặt SdServicesProvider một lần ở gốc ứng dụng, bên trong SdCoreProvider.</p>
      <Snippet code={provider} />
      <h2>Vị trí trên màn hình</h2>
      <p>
        Mặc định thông báo ở góc trên bên phải. <code>notify</code> đổi góc và khoảng cách tới mép, có thể
        khác trên điện thoại.
      </p>
      <Snippet code={place} />
    </>
  );
}
export function NotifyDemo() {
  const [position, move] = useState<SdNotifyPosition>('top-right');
  const configuration = useMemo(() => ({ notify: { position } }), [position]);
  return (
    <SdServicesProvider configuration={configuration}>
      <Messages position={position} move={move} />
      <Setup />
    </SdServicesProvider>
  );
}

const reasons = [
  { id: 'price', name: 'Sai giá' },
  { id: 'stock', name: 'Hết hàng' },
  { id: 'address', name: 'Không giao tới địa chỉ này' },
];
const options = { items: reasons, valueField: 'id', displayField: 'name', required: true };
const views = ['theo màn hình', 'dialog', 'bottom-sheet'] as const;

function Questions() {
  const ask = useSdConfirm();
  const [answer, report] = useState('');
  const [view, place] = useState<(typeof views)[number]>('theo màn hình');
  const [escape, allow] = useState(false);
  const option = {
    view: view === 'theo màn hình' ? undefined : view,
    enableBackdropClose: escape,
  };
  const show = (question: Promise<unknown>) =>
    question.then(
      (value) => report(value == null ? 'Đã đồng ý' : 'Trả lời: ' + String(value)),
      () => report('Đã hủy'),
    );
  return (
    <Playground
      feedback={answer}
      code={`const { confirm, withActions } = useSdConfirm();

try {
  await confirm('Không thể khôi phục đơn hàng sau khi xóa.', {
    title: 'Xóa đơn DH-1042?',
    yesTitle: 'Xóa đơn',
    yesButtonColor: 'error',
  });
  await remove();
} catch {
  // Người dùng đã hủy.
}

// Trả về value của nút được bấm.
const choice = await withActions('Đơn còn thiếu địa chỉ giao.', {
  title: 'Lưu đơn DH-1042?',
  actions: [
    { value: 'back', title: 'Sửa tiếp' },
    { value: 'draft', title: 'Lưu nháp' },
    { value: 'save', title: 'Vẫn lưu' },
  ],
});`}
      onReset={() => {
        report('');
        place('theo màn hình');
        allow(false);
      }}
      controls={
        <>
          <Choice label="view" values={views} value={view} set={place} />
          <Toggle label="Hủy bằng Esc hoặc bấm ra ngoài" value={escape} set={allow} />
        </>
      }
    >
      <div className="demo-row">
        <SdButton
          type="fill"
          color="error"
          title="Xóa đơn hàng"
          onClick={() =>
            void show(
              ask.confirm('Không thể khôi phục đơn hàng sau khi xóa.', {
                ...option,
                title: 'Xóa đơn DH-1042?',
                yesTitle: 'Xóa đơn',
                yesButtonColor: 'error',
              }),
            )
          }
        />
        <SdButton
          title="Nhập lý do"
          onClick={() =>
            void show(
              ask.withInput('Người tạo đơn sẽ nhận được lý do này.', {
                ...option,
                title: 'Từ chối đơn DH-1042',
                label: 'Lý do',
                required: true,
                yesTitle: 'Từ chối',
                noTitle: 'Hủy bỏ',
                yesButtonColor: 'warning',
              }),
            )
          }
        />
        <SdButton
          title="Ba lựa chọn"
          onClick={() =>
            void show(
              ask.withActions('Đơn còn thiếu địa chỉ giao.', {
                ...option,
                title: 'Lưu đơn DH-1042?',
                actions: [
                  { value: 'back', title: 'Sửa tiếp' },
                  { value: 'draft', title: 'Lưu nháp' },
                  { value: 'save', title: 'Vẫn lưu' },
                ],
              }),
            )
          }
        />
        <SdButton
          title="Chọn một"
          onClick={() =>
            void show(ask.withRadio('Vì sao bạn hủy đơn?', { ...option, ...options, display: 'column' }))
          }
        />
        <SdButton
          title="Chọn từ danh sách"
          onClick={() => void show(ask.withSelect('Vì sao bạn hủy đơn?', { ...option, ...options }))}
        />
        <SdButton
          title="Chọn ngày"
          onClick={() =>
            void show(ask.withDate('Giao lại vào ngày nào?', { ...option, required: true, min: 'TODAY' }))
          }
        />
      </div>
    </Playground>
  );
}
export function ConfirmDemo() {
  return (
    <SdServicesProvider>
      <Questions />
      <Setup />
    </SdServicesProvider>
  );
}

const saved = { name: 'Nguyễn Hà', phone: '0901 234 567' };
function Customer({ own }: { own: boolean }) {
  const [stored, store] = useState(saved);
  const [draft, edit] = useState(saved);
  const [open, show] = useState(false);
  const [result, report] = useState('');
  const { withRadio } = useSdConfirm();
  const dirty = draft.name !== stored.name || draft.phone !== stored.phone;
  const unsaved = useSdUnsavedChanges({
    id: 'customer',
    isDirty: dirty,
    message: 'Thông tin khách hàng chưa được lưu.',
    save: () => {
      store(draft);
      report('Đã lưu');
    },
    discard: () => {
      edit(stored);
      report('Đã bỏ thay đổi');
    },
  });
  const adapter: SdUnsavedChangesConfirmationAdapter = {
    confirm: ({ message }) =>
      withRadio<'save' | 'discard'>(message, {
        title: 'Rời khỏi biểu mẫu?',
        items: [
          { id: 'save', name: 'Lưu rồi rời đi' },
          { id: 'discard', name: 'Bỏ thay đổi' },
        ],
        valueField: 'id',
        displayField: 'name',
        display: 'column',
        defaultValue: 'save',
        yesTitle: 'Tiếp tục',
        noTitle: 'Ở lại',
        closeOnNavigation: false,
      }),
  };
  return (
    <div className="demo-stack">
      <div className="demo-row">
        <SdButton type="fill" color="primary" title="Sửa khách hàng" onClick={() => show(true)} />
        {dirty && <SdBadge color="warning" title="Chưa lưu" />}
        <span>
          {stored.name} · {stored.phone}
        </span>
      </div>
      <p role="status">{result}</p>
      <SdModal
        open={open}
        onOpenChange={show}
        title="Sửa khách hàng"
        beforeClose={createSdUnsavedChangesCloseGuard(unsaved, own ? { adapter } : {})}
        footer={
          <SdButton
            type="fill"
            color="primary"
            title="Lưu"
            disabled={!dirty}
            onClick={() => void unsaved.saveAll()}
          />
        }
      >
        <div className="demo-stack">
          <SdInput
            label="Họ tên"
            model={draft.name}
            onModelChange={(name) => edit({ ...draft, name: name ?? '' })}
          />
          <SdInput
            label="Điện thoại"
            model={draft.phone}
            onModelChange={(phone) => edit({ ...draft, phone: phone ?? '' })}
          />
        </div>
      </SdModal>
    </div>
  );
}
export function UnsavedChangesDemo() {
  const [own, replace] = useState(false);
  const [version, restart] = useState(0);
  return (
    <SdServicesProvider>
      <Playground
        code={`const unsaved = useSdUnsavedChanges({
  id: 'customer',
  isDirty: draft !== stored,
  message: 'Thông tin khách hàng chưa được lưu.',
  save: () => store(draft),
  discard: () => edit(stored),
});

<SdModal title="Sửa khách hàng"
  beforeClose={createSdUnsavedChangesCloseGuard(unsaved${own ? ', { adapter }' : ''})}>…</SdModal>`}
        onReset={() => {
          replace(false);
          restart(version + 1);
        }}
        controls={
          <>
            <Toggle label="Dùng câu hỏi riêng" value={own} set={replace} />
            <p className="note">
              Sửa một ô rồi đóng hộp thoại. Nút lưu chỉ có khi form khai báo save. Khi chưa lưu, trình duyệt
              cũng hỏi trước lúc đóng hoặc tải lại trang.
            </p>
          </>
        }
      >
        <Customer key={version} own={own} />
      </Playground>
      <Setup />
    </SdServicesProvider>
  );
}

const names = { mobile: 'điện thoại', tablet: 'máy tính bảng', desktop: 'máy tính' } as const;
function Reading() {
  const { width, height, currentBreakpoint } = useSdViewport();
  return (
    <p>
      Cửa sổ rộng <b>{width}</b>, cao <b>{height}</b> pixel, thuộc nhóm{' '}
      <SdBadge color="info" title={names[currentBreakpoint]} />
    </p>
  );
}
const wide = { viewport: { breakpoints: { mobile: 0, tablet: 1000, desktop: 1800 } } };
export function ViewportDemo() {
  const [custom, change] = useState(false);
  return (
    <Playground
      code={`const { isMobile, currentBreakpoint } = useSdViewport();

return isMobile ? <OrderCards /> : <OrderTable />;`}
      onReset={() => change(false)}
      controls={
        <>
          <Toggle label="Mốc riêng 1000 và 1800" value={custom} set={change} />
          <p className="note">Đổi kích thước cửa sổ để xem giá trị thay đổi.</p>
        </>
      }
    >
      <SdServicesProvider configuration={custom ? wide : undefined}>
        <Reading />
      </SdServicesProvider>
    </Playground>
  );
}
