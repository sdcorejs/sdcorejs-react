import { useState } from 'react';
import {
  SdButton,
  SdDate,
  SdInput,
  useSdForm,
  type SdCustomValidator,
  type SdDateModelValue,
} from '@sdcorejs/react';
import { sourceOf } from './library';
import { Snippet } from './snippet';

const used = ['an@example.com', 'ha@example.com'];
/** Outside of the component, so that a render does not start the check again. */
const free: SdCustomValidator<string> = async (email) => {
  await new Promise((done) => setTimeout(done, 400));
  return email && used.includes(email.toLowerCase()) ? 'Email này đã có tài khoản' : '';
};

function Account({ again }: { again: () => void }) {
  const form = useSdForm();
  const [name, setName] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [start, setStart] = useState<SdDateModelValue>(null);
  const [refused, refuse] = useState<string>();
  const [result, show] = useState('');
  return (
    <form
      className="input-example"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        form.markAllAsTouched();
        if (!form.valid)
          return show(form.pending ? 'Đang kiểm tra email, hãy thử lại.' : 'Còn trường chưa đúng.');
        // The answer of a server can name a field as well.
        if (name?.trim().toLowerCase() === 'admin') return refuse('Tên này không dùng được');
        show('Đã lưu: ' + JSON.stringify(form.value));
      }}
    >
      <SdInput
        form={form}
        name="name"
        label="Họ tên"
        required
        inlineError={refused}
        model={name}
        onModelChange={(value) => {
          setName(value);
          refuse(undefined);
        }}
      />
      <SdInput
        form={form}
        name="email"
        label="Email"
        required
        pattern="EMAIL"
        validator={free}
        model={email}
        onModelChange={setEmail}
      />
      <SdDate form={form} name="start" label="Ngày bắt đầu" model={start} onModelChange={setStart} />
      <div className="button-row">
        <SdButton title="Lưu" type="fill" color="primary" htmlType="submit" />
        <SdButton title="Làm lại" onClick={again} />
      </div>
      <output aria-live="polite">{result}</output>
    </form>
  );
}

const examples = [
  ['booking', 'Lịch đào tạo', 'mọi loại trường trong một biểu mẫu, có trường chỉ hiện khi cần'],
  ['customers', 'Khách hàng', 'thêm và sửa trong hộp thoại, kiểm tra trùng'],
  ['products', 'Sản phẩm', 'thêm và sửa trong bảng bên'],
] as const;

export function FormsGuide() {
  const [run, restart] = useState(0);
  return (
    <>
      <p>
        <code>useSdForm()</code> gom các trường vào một biểu mẫu. Mỗi trường nhận <code>form</code> và một{' '}
        <code>name</code>. Component cha vẫn giữ giá trị qua <code>model</code> và <code>onModelChange</code>.
      </p>
      <div className="example">
        <Account key={run} again={() => restart(run + 1)} />
      </div>
      <p>
        Bấm Lưu khi còn trống để thấy lỗi. Email <code>an@example.com</code> bị báo trùng sau khi kiểm tra bất
        đồng bộ. Tên <code>admin</code> nhận lỗi như từ máy chủ trả về.
      </p>
      <h2>Khai báo và lưu</h2>
      <Snippet
        code={`function Account() {
  const form = useSdForm();
  const [name, setName] = useState<string | null>(null);

  return (
    <form noValidate onSubmit={(event) => {
      event.preventDefault();
      form.markAllAsTouched(); // Hiện lỗi của mọi trường
      if (form.valid) save(form.value);
    }}>
      <SdInput form={form} name="name" label="Họ tên" required
        model={name} onModelChange={setName} />
      <SdButton title="Lưu" type="fill" color="primary" htmlType="submit" />
    </form>
  );
}`}
      />
      <p>
        Đọc <code>form.valid</code>, <code>form.invalid</code>, <code>form.pending</code> và{' '}
        <code>form.value</code> trong hàm xử lý sự kiện. Chúng không làm component cha render lại khi người
        dùng gõ. Trường <code>disabled</code> không có trong <code>form.value</code>.
      </p>
      <h2>Quy tắc riêng</h2>
      <Snippet
        code={`// Đặt ngoài component để mỗi lần render không kiểm tra lại
const free: SdCustomValidator<string> = async (email) =>
  (await exists(email)) ? 'Email này đã có tài khoản' : '';

<SdInput form={form} name="email" label="Email" required pattern="EMAIL"
  validator={free} model={email} onModelChange={setEmail} />`}
      />
      <p>
        <code>validator</code> trả về câu báo lỗi, hoặc chuỗi rỗng khi giá trị đúng. Trong lúc chờ,{' '}
        <code>form.pending</code> là true và <code>form.valid</code> là false.
      </p>
      <h2>Lỗi từ máy chủ</h2>
      <Snippet
        code={`<SdInput form={form} name="name" label="Họ tên" inlineError={refused}
  model={name} onModelChange={(value) => {
    setName(value);
    refuse(undefined); // Người dùng đã sửa
  }} />`}
      />
      <h2>Đặt lại</h2>
      <p>
        <code>form.reset()</code> xóa trạng thái đã chạm và đã sửa. Ứng dụng tự gán lại giá trị ban đầu trong
        cùng sự kiện.
      </p>
      <h2>Ví dụ hoàn chỉnh</h2>
      <ul>
        {examples.map(([path, name, text]) => (
          <li key={path}>
            <a href={'#' + path}>{name}</a>: {text}.
          </li>
        ))}
      </ul>
      <p>
        Mã của các ví dụ nằm trong <a href={sourceOf('showcase/src', '')}>thư mục showcase</a> trên GitHub.
      </p>
    </>
  );
}
