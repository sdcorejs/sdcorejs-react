import { useState } from 'react';
import {
  SD_API_CONTRACT_CONFIGURATION,
  SdApiContractBuilder,
  sdApiContractCreateSample,
  sdApiContractInvalidSample,
  sdApiContractSearchSample,
  type SdApiContract,
  type SdApiContractConfiguration,
} from '@sdcorejs/react/components/api-contract-builder';
import { SdCodeEditor, type CodeLanguage } from '@sdcorejs/react/components/code-editor';
import { Choice, Playground, Reference, Toggle } from './ui';

const codes: Record<CodeLanguage, unknown> = {
  json: { code: 'PO-0192', approved: true, total: 1250000, lines: [{ item: 'Gạo ST25', quantity: 20 }] },
  typescript: `interface Order {
  code: string;
  total: number;
}

// Đơn từ một triệu đồng trở lên cần người duyệt.
export const needsApproval = ({ total }: Order) => total >= 1_000_000;`,
  html: `<!-- Mẫu thư báo giao hàng -->
<p class="greeting">Chào <strong>{{ name }}</strong>,</p>
<a href="https://example.com/orders">Xem đơn hàng</a>`,
  css: `.greeting {
  color: #0f766e;
  font-weight: 600;
}`,
  scss: `$accent: #0f766e;

.order {
  &:hover {
    color: $accent;
  }
}`,
};
export function CodePage() {
  const [language, setLanguage] = useState<CodeLanguage>('json');
  const [viewed, setViewed] = useState(false);
  const [models, setModels] = useState(codes);
  const model = models[language];
  return (
    <>
      <Playground
        wide
        code={`<SdCodeEditor language="${language}" model={model} onModelChange={setModel}${viewed ? ' viewed' : ''} />`}
        feedback={'model là ' + (typeof model === 'string' ? 'chuỗi' : 'đối tượng')}
        onReset={() => {
          setLanguage('json');
          setViewed(false);
          setModels(codes);
        }}
        controls={
          <>
            <Choice
              label="Ngôn ngữ"
              values={['json', 'typescript', 'html', 'css', 'scss'] as const}
              value={language}
              set={setLanguage}
            />
            <Toggle label="Chỉ xem" value={viewed} set={setViewed} />
          </>
        }
      >
        <div style={{ width: '100%', maxWidth: 720 }}>
          <SdCodeEditor
            language={language}
            model={model}
            viewed={viewed}
            maxHeight="320px"
            ariaLabel="Mã của đơn hàng"
            onModelChange={(value) => setModels((all) => ({ ...all, [language]: value }))}
          />
        </div>
      </Playground>
      <Reference name="SdCodeEditor" path="components/code-editor" />
    </>
  );
}

const variables: SdApiContractConfiguration = {
  env: {
    baseUrl: { type: 'string', label: 'Địa chỉ API' },
    token: { type: 'string', label: 'Mã truy cập', sensitive: true },
    userId: { type: 'string', label: 'Người đang đăng nhập' },
  },
};
const samples = {
  search: sdApiContractSearchSample,
  create: sdApiContractCreateSample,
  invalid: sdApiContractInvalidSample,
  none: () => null,
};
type Sample = keyof typeof samples;
export function ContractPage() {
  const [sample, setSample] = useState<Sample>('search');
  const [contract, setContract] = useState<SdApiContract | null>(samples.search);
  const [viewed, setViewed] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [valid, setValid] = useState(true);
  const [changes, setChanges] = useState(0);
  const start = (next: Sample) => {
    setSample(next);
    setContract(samples[next]());
    setChanges(0);
  };
  return (
    <>
      <Playground
        wide
        code={`<SD_API_CONTRACT_CONFIGURATION value={variables}>
  <SdApiContractBuilder model={contract} onModelChange={setContract}${viewed ? ' mode="view"' : ''}${disabled ? ' disabled' : ''} />
</SD_API_CONTRACT_CONFIGURATION>`}
        feedback={`${valid ? 'Hợp lệ' : 'Chưa hợp lệ'} · onModelChange × ${changes}`}
        onReset={() => {
          start('search');
          setViewed(false);
          setDisabled(false);
        }}
        controls={
          <>
            <Choice
              label="Contract mẫu"
              labels={{ search: 'Tìm kiếm', create: 'Tạo mới', invalid: 'Có lỗi', none: 'Chưa có' }}
              values={['search', 'create', 'invalid', 'none'] as const}
              value={sample}
              set={start}
            />
            <Toggle label="Chỉ xem" value={viewed} set={setViewed} />
            <Toggle label="Khóa" value={disabled} set={setDisabled} />
          </>
        }
      >
        <SD_API_CONTRACT_CONFIGURATION value={variables}>
          <SdApiContractBuilder
            autoId="contract"
            model={contract}
            mode={viewed ? 'view' : 'edit'}
            disabled={disabled}
            onValidChange={setValid}
            onModelChange={(next) => {
              setContract(next);
              setChanges((count) => count + 1);
            }}
          />
        </SD_API_CONTRACT_CONFIGURATION>
      </Playground>
      <Reference name="SdApiContractBuilder" path="components/api-contract-builder" />
    </>
  );
}
