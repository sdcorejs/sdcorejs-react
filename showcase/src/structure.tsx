import { useEffect, useRef, useState } from 'react';
import {
  SdAnchor,
  SdAnchorItem,
  SdBadge,
  SdBreadcrumb,
  SdButton,
  SdInput,
  SdJobProgress,
  SdQuickAction,
  SdSection,
  SdSectionItem,
  SdServicesProvider,
  SdSplitter,
  SdSplitterPanel,
  SdStep,
  SdStepper,
  SdTab,
  SdTabGroup,
  SdView,
  SdWindow,
  useSdServices,
  type SdSplitterRef,
  type SdStepperRef,
  type SdTaskState,
  type SdWindowRef,
  useSdForm,
} from '@sdcorejs/react';
import { Choice, Playground, Reference, Toggle } from './ui';

const order = [
  ['Khách hàng', 'Nguyễn Hà'],
  ['Điện thoại', '0901 234 567'],
  ['Giao đến', '12 Trần Phú, Đà Nẵng'],
] as const;

export function ViewDemo() {
  const [empty, clear] = useState(false);
  return (
    <>
      <Playground
        code={`<SdView label="Email" display="ha@example.com" hyperlink="mailto:ha@example.com" />
<SdView label="Nhãn" display={${empty ? '[]' : "['Ưu tiên', 'Giao nhanh']"}} />
<SdView label="Trạng thái" display="Đã giao"
  renderValue={({ display }) => <SdBadge color="success" title={String(display)} />} />`}
        onReset={() => clear(false)}
        controls={<Toggle label="Chưa có dữ liệu" value={empty} set={clear} />}
      >
        <div className="demo-grid">
          <SdView
            label="Email"
            display={empty ? null : 'ha@example.com'}
            hyperlink={empty ? null : 'mailto:ha@example.com'}
          />
          <SdView label="Nhãn" display={empty ? [] : ['Ưu tiên', 'Giao nhanh']} />
          <SdView label="Số lượng" display={empty ? '' : 0} />
          <SdView
            label="Trạng thái"
            display="Đã giao"
            renderValue={({ display }) => <SdBadge color="success" title={String(display)} />}
          />
        </div>
      </Playground>
      <Reference name="SdView" path="components/view" />
    </>
  );
}

export function SectionDemo() {
  const [collapsible, fold] = useState(true);
  const [appearance, look] = useState<'elevated' | 'outlined' | 'flush'>('elevated');
  const [dividers, line] = useState<'all' | 'header' | 'footer' | 'none'>('all');
  return (
    <>
      <Playground
        code={`<SdSection title="Thông tin giao hàng" subTitle="Cập nhật 10 phút trước" icon="inventory_2"
  appearance="${appearance}" dividers="${dividers}" collapsible={${collapsible}}
  headerRight={<SdButton size="sm" title="Sửa" />}
  footerRight={<SdButton title="In phiếu" />}>
  <SdSectionItem label="Khách hàng">Nguyễn Hà</SdSectionItem>
</SdSection>`}
        onReset={() => {
          fold(true);
          look('elevated');
          line('all');
        }}
        controls={
          <>
            <Toggle label="Thu gọn được" value={collapsible} set={fold} />
            <Choice
              label="appearance"
              values={['elevated', 'outlined', 'flush']}
              value={appearance}
              set={look}
            />
            <Choice
              label="dividers"
              values={['all', 'header', 'footer', 'none']}
              value={dividers}
              set={line}
            />
          </>
        }
      >
        <SdSection
          title="Thông tin giao hàng"
          subTitle="Cập nhật 10 phút trước"
          icon="inventory_2"
          appearance={appearance}
          dividers={dividers}
          collapsible={collapsible}
          headerRight={<SdButton size="sm" title="Sửa" />}
          footerRight={<SdButton prefixIcon="print" title="In phiếu" />}
        >
          {order.map(([label, value]) => (
            <SdSectionItem key={label} label={label}>
              {value}
            </SdSectionItem>
          ))}
          <SdSectionItem label="Phí giao hàng" labelWidth="auto">
            30.000 ₫
          </SdSectionItem>
        </SdSection>
      </Playground>
      <Reference name="SdSection" path="components/section" parts={['SdSectionItem']} />
    </>
  );
}

const trail = [
  { label: 'Trang chủ', url: '#button', icon: 'home' },
  { label: 'Bán hàng', clickable: true },
  { label: 'Đơn hàng', url: '#breadcrumb' },
  { label: 'Tháng 12', url: '#breadcrumb' },
  { label: () => Promise.resolve('Đà Nẵng'), url: '#breadcrumb' },
  { label: 'Đơn DH-1042' },
];
export function BreadcrumbDemo() {
  const [all, expand] = useState(false);
  const [last, log] = useState('');
  return (
    <>
      <Playground
        code={`<SdBreadcrumb maxItems={${all ? 6 : 4}}
  items={[{ label: 'Trang chủ', url: '/', icon: 'home' }, …, { label: 'Đơn DH-1042' }]}
  onItemActivate={(item, event) => { event.preventDefault(); navigate(item.url); }} />`}
        onReset={() => {
          expand(false);
          log('');
        }}
        feedback={last}
        controls={<Toggle label="Hiện đủ các cấp" value={all} set={expand} />}
      >
        <SdBreadcrumb
          items={trail}
          maxItems={all ? 6 : 4}
          ariaLabel="Vị trí trang"
          onItemActivate={(item, event) => {
            event.preventDefault();
            log('onItemActivate: ' + (item.url ?? 'nút'));
          }}
        />
      </Playground>
      <Reference name="SdBreadcrumb" path="components/breadcrumb" />
    </>
  );
}

const files = ['Hợp đồng', 'Phụ lục 1', 'Phụ lục 2'];
export function TabDemo() {
  const [variant, look] = useState<'line' | 'pills' | 'segmented'>('line');
  const [closable, allow] = useState(false);
  const [keep, preserve] = useState(false);
  const [stretch, fill] = useState(false);
  const [sync, write] = useState(false);
  const [open, setOpen] = useState(files);
  return (
    <>
      <Playground
        code={`<SdTabGroup variant="${variant}" stretchTabs={${stretch}} preserveContent={${keep}}
  autoId="order" syncQueryParams={${sync}} aria-label="Đơn hàng">
  <SdTab label="Chung" icon="description">…</SdTab>
  <SdTab label="Lịch sử" badge={3}>…</SdTab>
</SdTabGroup>`}
        onReset={() => {
          look('line');
          allow(false);
          preserve(false);
          fill(false);
          write(false);
          setOpen(files);
        }}
        controls={
          <>
            <Choice label="variant" values={['line', 'pills', 'segmented']} value={variant} set={look} />
            <Toggle label="Chia đều chiều ngang" value={stretch} set={fill} />
            <Toggle label="Giữ nội dung đã mở" value={keep} set={preserve} />
            <Toggle label="Ghi tab đang mở vào địa chỉ" value={sync} set={write} />
            <Toggle label="Đóng được tài liệu" value={closable} set={allow} />
          </>
        }
      >
        <div className="demo-stack">
          <SdTabGroup
            variant={variant}
            stretchTabs={stretch}
            preserveContent={keep}
            autoId="order"
            syncQueryParams={sync}
            aria-label="Đơn hàng"
          >
            <SdTab label="Chung" icon="description">
              <SdInput label="Ghi chú" />
            </SdTab>
            <SdTab label="Lịch sử" icon="history" badge={3} ariaLabel="Lịch sử, 3 thay đổi">
              Đã đóng gói lúc 09:20.
            </SdTab>
            <SdTab label="Hoàn tiền" disabled>
              Chưa phát sinh.
            </SdTab>
          </SdTabGroup>
          <SdTabGroup
            variant={variant}
            stretchTabs={false}
            aria-label="Tài liệu"
            onTabClosed={({ index }) => setOpen((list) => list.filter((_, i) => i !== index))}
          >
            {open.map((name) => (
              <SdTab key={name} label={name} closable={closable}>
                Nội dung {name.toLowerCase()}.
              </SdTab>
            ))}
          </SdTabGroup>
        </div>
      </Playground>
      <Reference name="SdTabGroup" path="components/tab" parts={['SdTab']} />
    </>
  );
}

export function StepperDemo() {
  const ref = useRef<SdStepperRef>(null);
  const [vertical, turn] = useState(false);
  const [bottom, place] = useState(false);
  const [linear, order] = useState(true);
  const [failed, fail] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const form = useSdForm();
  return (
    <>
      <Playground
        code={`<SdStepper ref={ref} linear={${linear}} orientation="${vertical ? 'vertical' : 'horizontal'}"
  labelPosition="${bottom ? 'bottom' : 'end'}">
  <SdStep label="Khách hàng" stepControl={{ invalid: !name }}>
    <SdInput form={form} name="name" label="Họ tên" required model={name} onModelChange={setName} />
  </SdStep>
  <SdStep label="Quà tặng" optional>…</SdStep>
  <SdStep label="Thanh toán"${failed ? ' state="error" errorMessage="Thẻ bị từ chối"' : ''}>…</SdStep>
</SdStepper>
<SdButton title="Tiếp tục" onClick={() => {
  form.markAllAsTouched(); // Hiện lỗi của bước chưa xong
  ref.current?.next();
}} />`}
        onReset={() => {
          form.reset();
          turn(false);
          place(false);
          order(true);
          fail(false);
          setName(null);
          ref.current?.reset();
        }}
        controls={
          <>
            <Toggle label="Xếp dọc" value={vertical} set={turn} />
            <Toggle label="Nhãn bên dưới" value={bottom} set={place} />
            <Toggle label="Đi theo thứ tự" value={linear} set={order} />
            <Toggle label="Bước thanh toán lỗi" value={failed} set={fail} />
          </>
        }
      >
        <div className="demo-stack">
          <SdStepper
            ref={ref}
            aria-label="Tạo đơn"
            linear={linear}
            orientation={vertical ? 'vertical' : 'horizontal'}
            labelPosition={bottom ? 'bottom' : 'end'}
          >
            <SdStep label="Khách hàng" stepControl={{ invalid: !name }}>
              <SdInput form={form} name="name" label="Họ tên" required model={name} onModelChange={setName} />
            </SdStep>
            <SdStep label="Quà tặng" optional>
              Gói quà miễn phí cho đơn trên 500.000 ₫.
            </SdStep>
            <SdStep label="Thanh toán" state={failed ? 'error' : undefined} errorMessage="Thẻ bị từ chối">
              Trả tiền khi nhận hàng.
            </SdStep>
          </SdStepper>
          <div className="demo-row">
            <SdButton title="Quay lại" onClick={() => ref.current?.previous()} />
            <SdButton
              type="fill"
              color="primary"
              title="Tiếp tục"
              onClick={() => {
                form.markAllAsTouched();
                ref.current?.next();
              }}
            />
          </div>
        </div>
      </Playground>
      <Reference name="SdStepper" path="components/stepper" parts={['SdStep']} />
    </>
  );
}

export function SplitterDemo() {
  const ref = useRef<SdSplitterRef>(null);
  const [vertical, turn] = useState(false);
  const [locked, lock] = useState(false);
  const [sizes, log] = useState('');
  return (
    <>
      <Playground
        code={`<SdSplitter orientation="${vertical ? 'vertical' : 'horizontal'}" disabled={${locked}} storageKey="orders">
  <SdSplitterPanel panelId="list" size={200} unit="px" minSize={120} collapsible>…</SdSplitterPanel>
  <SdSplitterPanel panelId="detail">…</SdSplitterPanel>
</SdSplitter>`}
        onReset={() => {
          turn(false);
          lock(false);
          log('');
          ref.current?.resetLayout();
        }}
        feedback={sizes}
        controls={
          <>
            <Toggle label="Xếp dọc" value={vertical} set={turn} />
            <Toggle label="Khóa kích thước" value={locked} set={lock} />
            <SdButton title="Ẩn hoặc hiện danh sách" onClick={() => ref.current?.toggle('list')} />
          </>
        }
      >
        <div className="demo-frame">
          <SdSplitter
            ref={ref}
            orientation={vertical ? 'vertical' : 'horizontal'}
            disabled={locked}
            onLayoutChange={({ panels }) =>
              log(
                'onLayoutChange: ' +
                  panels
                    .map((panel) => (panel.collapsed ? 'ẩn' : Math.round(panel.size * 100) / 100))
                    .join(' · '),
              )
            }
          >
            <SdSplitterPanel
              panelId="list"
              aria-label="Danh sách"
              size={vertical ? 120 : 180}
              unit="px"
              minSize={80}
              collapsible
            >
              <div className="demo-pad">DH-1042 · DH-1041 · DH-1040</div>
            </SdSplitterPanel>
            <SdSplitterPanel panelId="detail" aria-label="Chi tiết">
              <div className="demo-pad">
                {order.map(([label, value]) => (
                  <SdView key={label} label={label} display={value} />
                ))}
              </div>
            </SdSplitterPanel>
          </SdSplitter>
        </div>
      </Playground>
      <Reference name="SdSplitter" path="components/splitter" parts={['SdSplitterPanel']} />
    </>
  );
}

const chapters = [
  ['general', 'Thông tin chung', 'description'],
  ['contact', 'Liên hệ', 'call'],
  ['delivery', 'Giao hàng', 'inventory_2'],
  ['history', 'Lịch sử thay đổi', 'history'],
] as const;
export function AnchorDemo() {
  const [hidden, hide] = useState(false);
  const [icons, decorate] = useState(true);
  return (
    <>
      <Playground
        code={`<SdAnchor autoId="profile" hideNav={${hidden}} aria-label="Mục lục" syncQueryParams>
  <SdAnchorItem itemKey="contact" title="Liên hệ"${icons ? ' icon="call"' : ''}>…</SdAnchorItem>
</SdAnchor>`}
        onReset={() => {
          hide(false);
          decorate(true);
        }}
        controls={
          <>
            <Toggle label="Biểu tượng" value={icons} set={decorate} />
            <Toggle label="Ẩn mục lục" value={hidden} set={hide} />
            <p className="note">Trên điện thoại, mục lục tự ẩn để nhường chỗ cho nội dung.</p>
          </>
        }
      >
        <div className="demo-frame">
          <SdAnchor autoId="profile" aria-label="Mục lục" hideNav={hidden} sidebarWidth="180px">
            {chapters.map(([key, title, icon]) => (
              <SdAnchorItem key={key} itemKey={key} title={title} icon={icons ? icon : undefined}>
                <div className="demo-chapter">
                  <h2>{title}</h2>
                  {order.map(([label, value]) => (
                    <SdView key={label} label={label} display={value} />
                  ))}
                </div>
              </SdAnchorItem>
            ))}
          </SdAnchor>
        </div>
      </Playground>
      <Reference name="SdAnchor" path="components/anchor" parts={['SdAnchorItem']} />
    </>
  );
}

const picks = ['DH-1042', 'DH-1041', 'DH-1040'];
export function QuickActionDemo() {
  const [chosen, choose] = useState<string[]>([]);
  const [contained, contain] = useState(false);
  return (
    <>
      <Playground
        code={`<SdQuickAction opened={selected.length > 0} contained={${contained}}
  message={\`Đã chọn \${selected.length} đơn\`}
  action={<SdButton title="In phiếu" onClick={print} />} />`}
        onReset={() => {
          choose([]);
          contain(false);
        }}
        controls={<Toggle label="Nằm trong vùng chứa" value={contained} set={contain} />}
      >
        <div className="demo-stack">
          <div className="demo-row">
            {picks.map((id) => (
              <Toggle
                key={id}
                label={id}
                value={chosen.includes(id)}
                set={(on) => choose((list) => (on ? [...list, id] : list.filter((other) => other !== id)))}
              />
            ))}
          </div>
          <SdQuickAction
            opened={chosen.length > 0}
            contained={contained}
            aria-label="Thao tác với đơn đã chọn"
            message={`Đã chọn ${chosen.length} đơn`}
            action={
              <>
                <SdButton prefixIcon="print" title="In phiếu" />
                <SdButton type="text" title="Bỏ chọn" onClick={() => choose([])} />
              </>
            }
          />
        </div>
      </Playground>
      <Reference name="SdQuickAction" path="components/quick-action" />
    </>
  );
}

const states: Record<string, SdTaskState> = {
  'đang chạy': { id: 'a', status: 'running', progress: 42, message: 'Đã ghi 420 trên 1.000 dòng.' },
  'chưa rõ': { id: 'a', status: 'running', message: 'Đang đếm số dòng.' },
  lỗi: { id: 'a', status: 'failed', progress: 42, error: 'Mất kết nối tới máy chủ.' },
  xong: { id: 'a', status: 'succeeded', progress: 100 },
};
function Export({ mode }: { mode: 'bar' | 'compact' | 'details' }) {
  const { task } = useSdServices();
  useEffect(() => {
    const job = task.watch({
      id: 'export',
      initialState: { id: 'export', status: 'running', progress: 0, title: 'Xuất đơn hàng tháng 12' },
      source: {
        mode: 'poll',
        intervalMs: 700,
        // The page has no server. Each request adds a share, as an endpoint would report it.
        load: ({ state }) => {
          const progress = state.status === 'queued' ? 0 : (state.progress ?? 0) + 12;
          const rows = Math.min(1000, progress * 10);
          return {
            ...state,
            progress,
            status: progress < 100 ? 'running' : 'succeeded',
            message: `Đã ghi ${rows} trên 1000 dòng.`,
          };
        },
      },
    });
    return () => job.destroy();
  }, [task]);
  return <SdJobProgress taskId="export" mode={mode} />;
}
export function JobProgressDemo() {
  const [mode, show] = useState<'bar' | 'compact' | 'details'>('details');
  const [name, pick] = useState('đang chạy');
  return (
    <>
      <Playground
        code={`const { task } = useSdServices();
useEffect(() => {
  const job = task.watch({ id: 'export', source: { mode: 'poll', load: loadExport } });
  return () => job.destroy();
}, [task]);
<SdJobProgress taskId="export" mode="${mode}" />`}
        onReset={() => {
          show('details');
          pick('đang chạy');
        }}
        controls={
          <>
            <Choice label="mode" values={['bar', 'compact', 'details']} value={mode} set={show} />
            <Choice label="state" values={Object.keys(states)} value={name} set={pick} />
          </>
        }
      >
        <div className="demo-stack">
          <SdServicesProvider>
            <Export mode={mode} />
          </SdServicesProvider>
          <SdJobProgress state={states[name]} mode={mode} title="Nhập danh sách khách hàng" />
        </div>
      </Playground>
      <Reference name="SdJobProgress" path="components/job-progress" />
    </>
  );
}

export function WindowDemo() {
  const first = useRef<SdWindowRef>(null);
  const second = useRef<SdWindowRef>(null);
  const [escape, allow] = useState(true);
  return (
    <>
      <Playground
        code={`const order = useRef<SdWindowRef>(null);
<SdButton title="Mở đơn DH-1042" onClick={() => order.current?.open()} />
<SdWindow ref={order} title="Đơn DH-1042" width="400px" disableEscapeClose={${!escape}}
  footerRight={<SdButton title="Lưu" />}>…</SdWindow>`}
        onReset={() => {
          allow(true);
          first.current?.forceClose();
          second.current?.forceClose();
        }}
        controls={
          <>
            <Toggle label="Đóng bằng phím Esc" value={escape} set={allow} />
            <p className="note">Trang phía sau vẫn dùng được. Mở cả hai cửa sổ để so sánh.</p>
          </>
        }
      >
        <div className="demo-row">
          <SdButton
            type="fill"
            color="primary"
            title="Mở đơn DH-1042"
            onClick={() => first.current?.open()}
          />
          <SdButton title="Mở khách hàng" onClick={() => second.current?.open()} />
        </div>
        <SdWindow
          ref={first}
          title="Đơn DH-1042"
          width="400px"
          disableEscapeClose={!escape}
          footerRight={
            <SdButton
              type="fill"
              color="primary"
              title="Lưu"
              onClick={() => {
                first.current?.startLoading();
                setTimeout(() => first.current?.stopLoading(), 1200);
              }}
            />
          }
        >
          <div className="demo-stack">
            {order.map(([label, value]) => (
              <SdView key={label} label={label} display={value} />
            ))}
            <SdInput label="Ghi chú" />
          </div>
        </SdWindow>
        <SdWindow ref={second} title="Khách hàng" width="340px" disableEscapeClose={!escape}>
          <SdView label="Hạng thành viên" display="Bạc" />
        </SdWindow>
      </Playground>
      <Reference name="SdWindow" path="components/window">
        <p className="note">
          <code>SdModalResizable</code> là tên cũ của thành phần này và sẽ được bỏ sau.
        </p>
      </Reference>
    </>
  );
}
