import { useRef, useState } from 'react';
import {
  SdButton,
  SdDesktop,
  SdHoverCopy,
  SdHref,
  SdMobile,
  SdScroll,
  SdTooltip,
  type SdHrefTarget,
  type SdScrollRef,
  type SdTooltipPosition,
} from '@sdcorejs/react';
import { Choice, Playground, Reference, Snippet, Toggle } from './ui';

const positions = ['top', 'bottom', 'left', 'right'] as const;
const delays = ['100', '600'] as const;

export function TooltipDemo() {
  const [position, place] = useState<SdTooltipPosition>('bottom');
  const [delay, wait] = useState<(typeof delays)[number]>('100');
  const [empty, clear] = useState(false);
  const option = { position, delay: Number(delay) };
  return (
    <>
      <Playground
        code={`<SdTooltip content="Chốt đơn và gửi kho đóng gói" position="${position}"${delay === '100' ? '' : ` delay={${delay}}`}>
  <SdButton title="Gửi kho" />
</SdTooltip>

{/* Nút bị khóa vẫn giải thích được lý do */}
<SdTooltip content="Đơn chưa có địa chỉ giao">
  <SdButton title="In vận đơn" disabled />
</SdTooltip>`}
        onReset={() => {
          place('bottom');
          wait('100');
          clear(false);
        }}
        controls={
          <>
            <Choice label="position" values={positions} value={position} set={place} />
            <Choice label="delay" values={delays} value={delay} set={wait} />
            <Toggle label="Không có nội dung" value={empty} set={clear} />
            <p className="note">Dùng phím Tab để mở ngay, phím Esc để đóng.</p>
          </>
        }
      >
        <div className="demo-row">
          <SdTooltip content={empty ? '' : 'Chốt đơn và gửi kho đóng gói'} {...option}>
            <SdButton type="fill" color="primary" title="Gửi kho" />
          </SdTooltip>
          <SdTooltip
            content={
              empty ? null : (
                <>
                  <strong>DH-1042</strong>
                  <br />
                  Nguyễn Hà, 12 Trần Phú
                </>
              )
            }
            {...option}
          >
            <SdButton title="Xem nhanh" />
          </SdTooltip>
          <SdTooltip content={empty ? undefined : 'Đơn chưa có địa chỉ giao'} {...option}>
            <SdButton title="In vận đơn" disabled />
          </SdTooltip>
        </div>
      </Playground>
      <Reference name="SdTooltip" path="directives">
        <h2>Khi nào dùng</h2>
        <p>
          Dùng để nói thêm về một nút hoặc một giá trị bị cắt ngắn. Thông tin bắt buộc phải đọc cần nằm sẵn
          trên trang, vì màn hình cảm ứng không có thao tác di chuột.
        </p>
      </Reference>
    </>
  );
}

export function HoverCopyDemo() {
  const [disabled, lock] = useState(false);
  const rows = [
    ['Mã đơn', 'DH-1042'],
    ['Điện thoại', '0901 234 567'],
    ['Mã vận đơn', 'VN8827310045'],
  ] as const;
  return (
    <>
      <Playground
        code={`<SdHoverCopy text={order.code}${disabled ? ' disabled' : ''}>{order.code}</SdHoverCopy>`}
        onReset={() => lock(false)}
        controls={
          <>
            <Toggle label="disabled" value={disabled} set={lock} />
            <p className="note">
              Nút hiện ra khi đưa chuột hoặc phím Tab tới. Trên màn hình cảm ứng nút luôn hiện.
            </p>
          </>
        }
      >
        <dl className="demo-facts">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <SdHoverCopy text={value.replaceAll(' ', '')} disabled={disabled}>
                  {value}
                </SdHoverCopy>
              </dd>
            </div>
          ))}
        </dl>
      </Playground>
      <Reference name="SdHoverCopy" path="directives">
        <p>
          Nhận thêm mọi thuộc tính của thẻ <code>span</code>.
        </p>
      </Reference>
    </>
  );
}

const links = [
  ['Trong ứng dụng', '/orders/1042?tab=items#note'],
  ['Trang ngoài', 'https://example.com/tra-cuu'],
  ['Không an toàn', 'javascript:alert(1)'],
  ['Trống', ''],
] as const;

export function HrefDemo() {
  const [target, go] = useState<SdHrefTarget>();
  return (
    <>
      <Playground
        code={`const navigate = useNavigate();

<SdHref url={item.url} onNavigate={({ url }) => navigate(url)}>
  {item.title}
</SdHref>`}
        onReset={() => go(undefined)}
        feedback={target && 'onNavigate: ' + JSON.stringify(target)}
        controls={
          <p className="note">
            Địa chỉ trong ứng dụng được giao cho router. Trang ngoài mở ở thẻ mới. Địa chỉ trống hoặc không an
            toàn không đi đâu cả.
          </p>
        }
      >
        <dl className="demo-facts">
          {links.map(([label, url]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <SdHref url={url} onNavigate={go}>
                  {url || 'Chưa có địa chỉ'}
                </SdHref>
              </dd>
            </div>
          ))}
        </dl>
      </Playground>
      <Reference name="SdHref" path="directives">
        <p>
          Nhận thêm mọi thuộc tính của thẻ <code>a</code>, trừ <code>href</code>.
        </p>
      </Reference>
    </>
  );
}

const cities = ['Hà Nội', 'Hải Phòng', 'Huế', 'Đà Nẵng', 'Nha Trang', 'Đà Lạt', 'TP. Hồ Chí Minh', 'Cần Thơ'];

export function ScrollDemo() {
  const area = useRef<SdScrollRef>(null);
  return (
    <>
      <Playground
        code={`const area = useRef<SdScrollRef>(null);

<SdScroll ref={area} style={{ height: 220 }} tabIndex={0} role="region" aria-label="Doanh thu theo kho">
  <table>…</table>
</SdScroll>

// Sau khi tìm kiếm hoặc sang trang khác
area.current?.scrollTop();`}
        onReset={() => area.current?.scrollTop()}
        controls={
          <>
            <SdButton title="Về dòng đầu" onClick={() => area.current?.scrollTop()} />
            <p className="note">Với chuột, thanh cuộn ngang chỉ hiện khi con trỏ ở trong vùng.</p>
          </>
        }
      >
        <SdScroll
          ref={area}
          className="demo-scroll"
          tabIndex={0}
          role="region"
          aria-label="Doanh thu theo kho"
        >
          <table>
            <thead>
              <tr>
                <th>Kho</th>
                {Array.from({ length: 12 }, (_, month) => (
                  <th key={month}>Tháng {month + 1}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cities.map((city, row) => (
                <tr key={city}>
                  <th scope="row">{city}</th>
                  {Array.from({ length: 12 }, (_, month) => (
                    <td key={month}>{120 + ((row * 37 + month * 53) % 280)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </SdScroll>
      </Playground>
      <Reference name="SdScroll" path="directives">
        <p>
          Nhận thêm mọi thuộc tính của thẻ <code>div</code>.
        </p>
      </Reference>
    </>
  );
}

export function DeviceDemo() {
  return (
    <>
      <Playground
        code={`<SdDesktop>
  <SdButton title="Xuất Excel" />
</SdDesktop>
<SdMobile>
  <SdButton title="Quét mã" />
</SdMobile>`}
        onReset={() => {}}
        controls={
          <p className="note">
            Dựa vào thiết bị, không dựa vào độ rộng cửa sổ. Dùng <a href="#viewport">SdViewportService</a> khi
            bố cục phụ thuộc vào độ rộng.
          </p>
        }
      >
        <div className="demo-row">
          <SdDesktop>
            <SdButton title="Xuất Excel (máy tính)" />
          </SdDesktop>
          <SdMobile>
            <SdButton title="Quét mã (điện thoại)" />
          </SdMobile>
        </div>
      </Playground>
      <h2>Import</h2>
      <Snippet code={`import { SdDesktop, SdMobile } from '@sdcorejs/react/directives';`} />
    </>
  );
}
