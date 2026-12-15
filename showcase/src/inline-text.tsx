import { useState } from 'react';
import { SdInlineText, SdInput, type SdInlineTextChrome } from '@sdcorejs/react';
import { Choice, Playground, Reference, Toggle } from './ui';

export function InlineTextDemo() {
  const [value, set] = useState('Hà Nội');
  const [chrome, choose] = useState<SdInlineTextChrome>('standalone');
  const [disabled, lock] = useState(false);
  const [clearable, clear] = useState(true);
  const [event, log] = useState('');
  const code = `import { useState } from 'react';
import { SdInlineText } from '@sdcorejs/react/forms/inline-text';

export function City() {
  const [city, setCity] = useState(${JSON.stringify(value)});
  return <SdInlineText aria-label="Thành phố" placeholder="Thành phố"
    chrome="${chrome}" disabled={${disabled}} clearable={${clearable}}
    value={city} onValueChange={setCity} />;
}`;
  return (
    <>
      <Playground
        code={code}
        feedback={
          <>
            value = {JSON.stringify(value)} · {event || 'Chưa có sự kiện'}
          </>
        }
        onReset={() => {
          set('Hà Nội');
          choose('standalone');
          lock(false);
          clear(true);
          log('');
        }}
        controls={
          <>
            <Choice label="chrome" values={['standalone', 'seamless'] as const} value={chrome} set={choose} />
            <div className="switches">
              <Toggle label="disabled" value={disabled} set={lock} />
              <Toggle label="clearable" value={clearable} set={clear} />
            </div>
            <p>Nhấn Enter hoặc Escape để xem sự kiện của ô nhập.</p>
          </>
        }
      >
        <SdInlineText
          aria-label="Thành phố"
          placeholder="Thành phố"
          chrome={chrome}
          value={value}
          disabled={disabled}
          clearable={clearable}
          onValueChange={(v) => {
            set(v);
            log('onValueChange');
          }}
          onCleared={() => log('onCleared')}
          onKeyupEnter={() => log('onKeyupEnter')}
          onKeydownEscape={() => log('onKeydownEscape')}
        />
      </Playground>
      <Reference name="SdInlineText" path="forms/inline-text">
        <h2>Dùng trong SdInput</h2>
        <p>
          Hai ô cùng lưu một thành phố. Ô bên dưới dùng <code>viewed="inline"</code> của SdInput. Gõ vào một
          trong hai ô để xem ô còn lại cập nhật. Độ rộng thay đổi theo nội dung hoặc gợi ý khi để trống.
        </p>
        <SdInput
          viewed="inline"
          label="Điểm giao hàng"
          placeholder="Điểm giao hàng"
          model={value}
          onModelChange={(v) => {
            set(v ?? '');
            log('SdInput · onModelChange');
          }}
          disabled={disabled}
          suffix={<span> · Việt Nam</span>}
        />
      </Reference>
    </>
  );
}
