import { useState, useRef } from 'react';
import { CheckOutlined, DownloadOutlined, PlusOutlined } from '@ant-design/icons';
import {
  SdButton,
  SdButtonItem,
  SdButtonItemDivider,
  SdInput,
  type SdButtonColor,
  type SdButtonType,
  type SdButtonSize,
  type SdInputRef,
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
  const code = `${icon ? "import { CheckOutlined } from '@ant-design/icons';\n" : ''}import { SdButton } from '@sdcorejs/react/components/button';

<SdButton
  title={${JSON.stringify(title)}}
  type="${type}"
  color="${color}"
  size="${size}"${icon ? '\n  prefixIcon={<CheckOutlined />}' : ''}${disabled ? '\n  disabled' : ''}${loading ? '\n  loading' : ''}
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
                    {color === c && <CheckOutlined />}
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
          prefixIcon={icon ? <CheckOutlined /> : undefined}
          onClick={() => click((n) => n + 1)}
        />
      </Playground>
      <section>
        <h2>Kiểu nút</h2>
        <div className="example">
          <SdButton
            type="fill"
            color="primary"
            prefixIcon={<PlusOutlined />}
            title="Tạo mới"
            onClick={() => variant('fill')}
          />
          <SdButton type="light" color="primary" title="Chỉnh sửa" onClick={() => variant('light')} />
          <SdButton
            type="outline"
            color="primary"
            prefixIcon={<DownloadOutlined />}
            title="Tải về"
            onClick={() => variant('outline')}
          />
          <SdButton type="text" color="primary" title="Chi tiết" onClick={() => variant('text')} />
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

export function InputDemo() {
  const [value, set] = useState<string | null>('Nguyễn Minh An'),
    [event, log] = useState('');
  const [required, requireValue] = useState(false),
    [clearable, allowClear] = useState(true),
    [readonly, lock] = useState(false),
    [disabled, disable] = useState(false),
    [error, fail] = useState(false);
  const [size, resize] = useState<SdButtonSize>('md');
  const [label, rename] = useState('Tên khách hàng');
  const [seed, recreate] = useState(0);
  const ref = useRef<SdInputRef>(null);
  const reset = () => {
    set('Nguyễn Minh An');
    log('');
    requireValue(false);
    allowClear(true);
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
    minlength={3} maxlength={50}${Object.entries({ required, disabled, readonly, clearable })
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
            <Choice label="size" values={sizes} value={size} set={resize} />
            <div className="switches">
              <Toggle label="required" value={required} set={requireValue} />
              <Toggle label="clearable" value={clearable} set={allowClear} />
              <Toggle label="readonly" value={readonly} set={lock} />
              <Toggle label="disabled" value={disabled} set={disable} />
              <Toggle label="inlineError" value={error} set={fail} />
            </div>
            <div className="actions">
              <button onClick={() => ref.current?.focus()} disabled={disabled}>
                focus()
              </button>
              <button onClick={() => ref.current?.clear()} disabled={disabled || readonly}>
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
            placeholder="Nhập họ và tên"
            helperText="Từ 3 đến 50 ký tự"
            name="customer"
            minlength={3}
            maxlength={50}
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
          Thử nhập một ký tự rồi rời ô. Lỗi xuất hiện sau khi người dùng chạm hoặc sửa. Xóa bằng nút sẽ trả về{' '}
          <code>null</code>. Trường bắt buộc, chỉ đọc hoặc bị khóa ẩn nút xóa. Khi ứng dụng gán lại model,
          component không phát sự kiện sửa.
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
