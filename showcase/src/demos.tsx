import { useState, useRef } from 'react';
import { IconCheck } from './icons.js';
import {
  SdButton,
  SdButtonItem,
  SdButtonItemDivider,
  SdInput,
  type SdButtonColor,
  type SdButtonType,
  type SdButtonSize,
  type SdInputRef,
  type SdInputMaskPreset,
} from '@sdcorejs/react';
import { Playground, Choice, Toggle, Reference, Snippet } from './ui';

const colors = ['primary', 'secondary', 'info', 'success', 'warning', 'error', 'black'] as const;
const sizes = ['sm', 'md', 'lg'] as const;

export function ButtonDemo() {
  const [command, selectCommand] = useState(
    'Dùng phím mũi tên để đổi mục, Enter để chọn hoặc Escape để đóng.',
  );
  const [type, variant] = useState<SdButtonType>('fill');
  const [color, choose] = useState<SdButtonColor>('primary');
  const [size, resize] = useState<SdButtonSize>('md');
  const [title, rename] = useState('Lưu thay đổi');
  const [loading, busy] = useState(false),
    [disabled, disable] = useState(false),
    [icon, showIcon] = useState(true);
  const [count, click] = useState(0);
  const reset = () => {
    variant('fill');
    choose('primary');
    resize('md');
    rename('Lưu thay đổi');
    busy(false);
    disable(false);
    showIcon(true);
    click(0);
  };
  const code = `import { SdButton } from '@sdcorejs/react/components/button';

<SdButton
  title={${JSON.stringify(title)}}
  type="${type}"
  color="${color}"
  size="${size}"${icon ? '\n  prefixIcon="check"' : ''}${disabled ? '\n  disabled' : ''}${loading ? '\n  loading' : ''}
  onClick={() => console.log('save')}
/>`;
  return (
    <>
      <Playground
        code={code}
        onReset={reset}
        feedback={count ? `onClick × ${count}` : undefined}
        controls={
          <>
            <label className="option">
              title
              <input value={title} maxLength={48} onChange={(e) => rename(e.target.value)} />
            </label>
            <Choice
              label="type"
              values={['fill', 'light', 'outline', 'text'] as const}
              value={type}
              set={variant}
            />
            <div className="option">
              color
              <div className="swatches" role="group" aria-label="color">
                {colors.map((c) => (
                  <button
                    key={c}
                    style={{ background: `var(--demo-${c})` }}
                    aria-label={c}
                    title={c}
                    aria-pressed={color === c}
                    onClick={() => choose(c)}
                  >
                    {color === c && <IconCheck />}
                  </button>
                ))}
              </div>
            </div>
            <Choice label="size" values={sizes} value={size} set={resize} />
            <div className="switches">
              <Toggle label="loading" value={loading} set={busy} />
              <Toggle label="disabled" value={disabled} set={disable} />
              <Toggle label="icon" value={icon} set={showIcon} />
            </div>
          </>
        }
      >
        <SdButton
          title={title || (!icon ? 'Lưu' : '')}
          tooltip={!title ? 'Lưu' : undefined}
          type={type}
          color={color}
          size={size}
          loading={loading}
          disabled={disabled}
          prefixIcon={icon ? 'check' : undefined}
          onClick={() => click((n) => n + 1)}
        />
      </Playground>
      <section>
        <h2>Kiểu nút</h2>
        <div className="example">
          <SdButton
            size="md"
            type="fill"
            color="primary"
            prefixIcon="add"
            title="Tạo mới"
            onClick={() => variant('fill')}
          />
          <SdButton
            size="md"
            type="light"
            color="primary"
            title="Chỉnh sửa"
            onClick={() => variant('light')}
          />
          <SdButton
            size="md"
            type="outline"
            color="primary"
            prefixIcon="download"
            title="Tải về"
            onClick={() => variant('outline')}
          />
          <SdButton size="md" type="text" color="primary" title="Chi tiết" onClick={() => variant('text')} />
        </div>
        <p>Chọn một nút để áp dụng kiểu tương ứng vào bản xem trước.</p>
      </section>
      <section>
        <h2>Menu thao tác</h2>
        <div className="example">
          <SdButton title="Tùy chọn" indicator={2} indicatorLabel="Hai thao tác">
            <SdButtonItemDivider title="Bản nháp" />
            <SdButtonItem onClick={() => selectCommand('Đã lưu bản nháp')}>Lưu bản nháp</SdButtonItem>
            <SdButtonItem onClick={() => selectCommand('Đã tạo bản sao')}>Tạo bản sao</SdButtonItem>
          </SdButton>
          <span>{command}</span>
        </div>
      </section>
      <section>
        <h2>Lệnh chính và menu</h2>
        <p>
          Có cả <code>onClick</code> và mục con thì nút chia đôi: phần chính chạy lệnh, mũi tên mở menu. Với{' '}
          <code>openOnHover</code>, menu mở khi rê chuột và nút không có mũi tên.
        </p>
        <div className="example">
          {(['fill', 'outline', 'light'] as const).map((type) => (
            <SdButton
              key={type}
              type={type}
              color="primary"
              title="Lưu đơn"
              onClick={() => selectCommand('Đã lưu đơn')}
            >
              <SdButtonItem onClick={() => selectCommand('Đã lưu và tạo đơn mới')}>
                Lưu và tạo đơn mới
              </SdButtonItem>
              <SdButtonItem onClick={() => selectCommand('Đã lưu và in')}>Lưu và in</SdButtonItem>
            </SdButton>
          ))}
          <SdButton title="Gửi duyệt" openOnHover onClick={() => selectCommand('Đã gửi duyệt')}>
            <SdButtonItem onClick={() => selectCommand('Đã gửi kèm ghi chú')}>Gửi kèm ghi chú</SdButtonItem>
          </SdButton>
        </div>
      </section>
      <section>
        <h2>Nút mở một trang</h2>
        <p>
          Có <code>link</code> thì nút là một liên kết thật: mở được trong tab mới, sao chép được địa chỉ. Khi
          bị khóa hoặc đang tải, liên kết không mở. Mục trong menu cũng nhận <code>link</code>.
        </p>
        <div className="example">
          <SdButton type="fill" color="primary" prefixIcon="edit" title="Sửa đơn" link="#input" />
          <SdButton title="Lịch sử" link="#notify" target="_blank" suffixIcon="open_in_new" />
          <SdButton title="Mở phần khác">
            <SdButtonItem link="#table">Danh sách đơn</SdButtonItem>
            <SdButtonItem link="#card">Thẻ khách hàng</SdButtonItem>
          </SdButton>
          <SdButton title="Chưa mở được" link="#input" disabled />
        </div>
        <Snippet
          code={`<SdButton title="Sửa đơn" link={['/orders', order.id, 'edit']} />
<SdButton title="Lịch sử" link="/history" queryParams={{ order: order.id }} target="_blank" />`}
        />
      </section>
      <Reference name="SdButton" path="components/button">
        <h2>Hành vi</h2>
        <p>
          Mặc định là <code>light</code>, <code>secondary</code>, <code>sm</code> và{' '}
          <code>htmlType="button"</code>. Nút chỉ nhận lần bấm đầu trong 300 ms. Khi bị khóa hoặc đang tải,
          nút ngừng phát sự kiện. Nút chỉ có biểu tượng cần tooltip để trình đọc màn hình nhận ra tên.
        </p>
        <Snippet
          code={
            '<sd-button type="fill" title="Lưu" (click)="save()" />\n<SdButton type="fill" title="Lưu" onClick={save} />'
          }
        />
      </Reference>
    </>
  );
}

const presets = [
  { name: 'VN_PHONE', label: 'Số điện thoại', sample: '0901234567' },
  { name: 'VN_ID', label: 'Số căn cước', sample: '001234567890' },
  { name: 'VN_TAX_CODE', label: 'Mã số thuế', sample: '0123456789123' },
  { name: 'BANK_ACCOUNT', label: 'Số tài khoản', sample: '0123456789' },
  { name: 'BUSINESS_CODE', label: 'Mã doanh nghiệp', sample: 'ABCD1234' },
] as const satisfies ReadonlyArray<{ name: SdInputMaskPreset; label: string; sample: string }>;

export function InputDemo() {
  const [mask, chooseMask] = useState<SdInputMaskPreset>();
  const [value, set] = useState<string | null>('Nguyễn Minh An'),
    [event, log] = useState('');
  const [required, requireValue] = useState(false),
    [clearable, allowClear] = useState(true),
    [blurOnEnter, setBlurOnEnter] = useState(false),
    [readonly, lock] = useState(false),
    [disabled, disable] = useState(false),
    [error, fail] = useState(false);
  const [size, resize] = useState<SdButtonSize>('md');
  const [label, rename] = useState('Tên khách hàng');
  const [seed, recreate] = useState(0);
  const ref = useRef<SdInputRef>(null);
  const reset = () => {
    chooseMask(undefined);
    set('Nguyễn Minh An');
    log('');
    requireValue(false);
    allowClear(true);
    setBlurOnEnter(false);
    lock(false);
    disable(false);
    fail(false);
    resize('md');
    rename('Tên khách hàng');
    recreate((s) => s + 1);
  };
  const code = `import { useState } from 'react';
import { SdInput } from '@sdcorejs/react/forms/input';

export function CustomerName() {
  const [name, setName] = useState<string | null>(${JSON.stringify(value)});
  return <SdInput
    label={${JSON.stringify(label)}} size="${size}"
    model={name} onModelChange={setName}
    ${mask ? 'mask="' + mask + '"' : 'minlength="03" maxlength="50"'} blurOnEnter="${blurOnEnter}"${Object.entries(
      {
        required,
        disabled,
        readonly,
        clearable,
      },
    )
      .filter(([, on]) => on)
      .map(([key]) => '\n    ' + key)
      .join('')}${error ? '\n    inlineError="Tên đã tồn tại"' : ''}
  />;
}`;
  return (
    <>
      <Playground
        code={code}
        onReset={reset}
        feedback={event}
        controls={
          <>
            <label className="option">
              label
              <input value={label} maxLength={48} onChange={(e) => rename(e.target.value)} />
            </label>
            <label className="option">
              mask
              <select
                value={mask ?? ''}
                onChange={(e) => {
                  const preset = presets.find((item) => item.name === e.target.value);
                  chooseMask(preset?.name);
                  rename(preset?.label ?? 'Tên khách hàng');
                  set(preset?.sample ?? 'Nguyễn Minh An');
                  log('');
                  recreate((key) => key + 1);
                }}
              >
                <option value="">Không định dạng</option>
                {presets.map((preset) => (
                  <option key={preset.name} value={preset.name}>
                    {preset.name}
                  </option>
                ))}
              </select>
            </label>
            <Choice label="size" values={sizes} value={size} set={resize} />
            <div className="switches">
              <Toggle label="required" value={required} set={requireValue} />
              <Toggle label="clearable" value={clearable} set={allowClear} />
              <Toggle label="blurOnEnter" value={blurOnEnter} set={setBlurOnEnter} />
              <Toggle label="readonly" value={readonly} set={lock} />
              <Toggle label="disabled" value={disabled} set={disable} />
              <Toggle label="inlineError" value={error} set={fail} />
            </div>
            <div className="actions">
              <button onClick={() => ref.current?.focus()} disabled={disabled}>
                focus()
              </button>
              <button onClick={(event) => ref.current?.clear(event)} disabled={disabled || readonly}>
                clear()
              </button>
            </div>
          </>
        }
      >
        <div className="input-example">
          <SdInput
            key={seed}
            ref={ref}
            label={label || 'Tên khách hàng'}
            mask={mask}
            placeholder={mask ? undefined : 'Nhập họ và tên'}
            helperText={mask ? 'Model gốc · ' + (value ?? 'null') : 'Từ 3 đến 50 ký tự'}
            name="customer"
            minlength={mask ? undefined : '03'}
            maxlength={mask ? undefined : '50'}
            blurOnEnter={blurOnEnter ? 'true' : 'false'}
            model={value}
            onModelChange={set}
            onSdChange={(v) => log('onSdChange · ' + JSON.stringify(v))}
            onSdFocus={() => log('onSdFocus')}
            onSdBlur={(v) => log('onSdBlur · ' + JSON.stringify(v))}
            onCleared={() => log('onCleared · null')}
            required={required}
            clearable={clearable}
            size={size}
            disabled={disabled}
            readonly={readonly}
            inlineError={error ? 'Tên đã tồn tại' : undefined}
          />
        </div>
      </Playground>
      <Reference name="SdInput" path="forms/input">
        <h2>Kiểm tra dữ liệu</h2>
        <p>
          Chọn một mẫu trong mục <code>mask</code>. Dấu phân cách được thêm khi hiển thị. Dữ liệu lưu trong
          model chỉ gồm ký tự được chấp nhận. Thử sửa giữa chuỗi rồi xem vị trí con trỏ. Với ô có mẫu, chỉ rời
          ô chưa làm hiện lỗi của giá trị gốc. Khi gửi biểu mẫu, dùng <code>form.markAllAsTouched()</code> để
          hiển thị các lỗi còn ẩn.
        </p>
        <p>
          Khi không dùng mẫu, thử nhập một ký tự rồi rời ô để xem lỗi. Xóa bằng nút sẽ trả về{' '}
          <code>null</code>. Trường bắt buộc, chỉ đọc hoặc bị khóa ẩn nút xóa. Khi ứng dụng gán lại model,
          component không phát sự kiện sửa.
        </p>
        <p>
          Bật <code>blurOnEnter</code> để rời ô khi nhấn Enter. Trong JSX, chuỗi <code>"false"</code> tắt tùy
          chọn. Giá trị <code>minlength="03"</code> yêu cầu ít nhất 3 ký tự khi ô có dữ liệu. Đọc{' '}
          <code>ref.current?.isFocused</code> để biết con trỏ đang ở trong ô. Khi dùng nút xóa riêng, truyền
          sự kiện vào <code>clear(event)</code> để ngăn sự kiện nhấp lan tới phần tử cha.
        </p>
        <Snippet
          code={
            '<sd-input [(model)]="name" (sdChange)="track($event)" />\n<SdInput model={name} onModelChange={setName} onSdChange={track} />'
          }
        />
      </Reference>
    </>
  );
}
