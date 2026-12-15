import { useState } from 'react';
import { SdLabel } from '@sdcorejs/react/forms/label';
import { Playground, Reference, Toggle } from './ui';

export function LabelDemo() {
  const [required, requireField] = useState(true);
  const [help, showHelp] = useState(true);
  const [text, setText] = useState('');
  const helperText = help ? 'Dùng địa chỉ thư điện tử của công ty.' : undefined;
  const code = `import { SdLabel } from '@sdcorejs/react/forms/label';

export function Contact() {
  return <>
    <SdLabel for="work-email" label="Email liên hệ"
      description="Địa chỉ nhận thông báo"
      required={${required}}${help ? ' helperText="' + helperText + '"' : ''} />
    <input id="work-email" type="email" autoComplete="email" required={${required}} />
  </>;
}`;
  return (
    <>
      <Playground
        code={code}
        onReset={() => {
          requireField(true);
          showHelp(true);
          setText('');
        }}
        controls={
          <>
            <Toggle label="required" value={required} set={requireField} />
            <Toggle label="helperText" value={help} set={showHelp} />
          </>
        }
        feedback={required ? 'Bắt buộc nhập email' : 'Có thể để trống email'}
      >
        <div className="input-example">
          <SdLabel
            for="work-email"
            label="Email liên hệ"
            description="Địa chỉ nhận thông báo"
            required={required}
            helperText={helperText}
          />
          <input
            className="contact-example"
            type="email"
            autoComplete="email"
            id="work-email"
            required={required}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
      </Playground>
      <Reference name="SdLabel" path="forms/label">
        <p className="note">
          Bấm vào nhãn để chuyển đến ô nhập. Dùng <code>for</code> với ô nhập gốc, hoặc ghép{' '}
          <code>labelId</code> với <code>aria-labelledby</code> cho điều khiển tùy chỉnh. Thuộc tính{' '}
          <code>required</code> của nhãn chỉ hiển thị dấu sao.
        </p>
      </Reference>
    </>
  );
}
