import { useRef, useState } from 'react';
import {
  SD_FORM_GENERIC_CONFIGURATION,
  SdFormBuilder,
  SdFormRender,
  type SdFormGenericCatalogItem,
  type SdFormGenericConfig,
  type SdFormGenericSchema,
  type SdFormRenderRef,
} from '@sdcorejs/react/components/form-generic';
import { SdUploadFileProvider } from '@sdcorejs/react/components/upload-file';
import { SdServicesProvider } from '@sdcorejs/react/services';
import { Choice, Playground, Reference, Toggle } from './ui';

const suppliers: SdFormGenericCatalogItem[] = [
  { value: 'ha-an', label: 'Công ty Hà An', data: { phone: '02438252525', address: 'Hoàn Kiếm, Hà Nội' } },
  { value: 'minh-long', label: 'Minh Long', data: { phone: '02743668899', address: 'Thuận An, Bình Dương' } },
  { value: 'dai-viet', label: 'Đại Việt', data: { phone: '02363822233', address: 'Hải Châu, Đà Nẵng' } },
];
const config: SdFormGenericConfig = {
  catalogs: [
    {
      id: 'suppliers',
      label: 'Nhà cung cấp',
      fields: [
        { name: 'phone', label: 'Điện thoại' },
        { name: 'address', label: 'Địa chỉ' },
      ],
      load: async () => suppliers,
    },
  ],
  templates: [
    {
      id: 'tax',
      label: 'Mã số thuế',
      field: {
        id: 'tax',
        type: 'textfield',
        key: 'taxCode',
        label: 'Mã số thuế',
        validation: { pattern: { value: '^\\d{10}$', message: 'Mã số thuế gồm 10 chữ số' } },
      },
    },
  ],
  validators: [
    {
      id: 'budget',
      label: 'Còn trong ngân sách',
      validate: ({ amount }) =>
        Number(amount) > 500_000_000 ? 'Số tiền vượt ngân sách 500 triệu đồng của quý.' : null,
    },
  ],
};
const half = { span: { desktop: 6, tablet: 6 } };
const urgent = { field: 'urgent', operator: 'EQUAL', data: true } as const;
const request: SdFormGenericSchema = {
  navigation: { type: 'steps', linear: true },
  variables: [{ key: 'department', label: 'Phòng ban' }],
  validations: [
    { type: 'function', validator: 'budget', alert: 'error' },
    {
      type: 'filter',
      filter: { field: 'amount', operator: 'GREATER_THAN', data: 100_000_000 },
      message: 'Đơn trên 100 triệu đồng cần thêm chữ ký của giám đốc.',
      alert: 'warning',
    },
  ],
  pages: [
    {
      id: 'page-need',
      label: 'Nhu cầu',
      description: 'Cho biết cần mua gì và khi nào cần.',
      elements: [
        {
          id: 'group-item',
          type: 'group',
          label: 'Thông tin mua',
          icon: 'shopping_cart',
          color: 'primary',
          elements: [
            {
              id: 'title',
              type: 'textfield',
              key: 'title',
              label: 'Nội dung',
              placeholder: 'Ví dụ: Máy in cho phòng kế toán',
              validation: { required: true, maxLength: 120 },
            },
            {
              id: 'amount',
              type: 'number',
              key: 'amount',
              label: 'Số tiền dự kiến',
              subtype: 'currency',
              currency: 'VND',
              layout: half,
              validation: { required: true, min: 0 },
            },
            {
              id: 'due',
              type: 'datetime',
              key: 'due',
              label: 'Cần trước ngày',
              layout: half,
              validation: { min: 'today' },
            },
          ],
        },
        { id: 'urgent', type: 'checkbox', key: 'urgent', label: 'Mua gấp' },
        {
          id: 'reason',
          type: 'textarea',
          key: 'reason',
          label: 'Lý do mua gấp',
          rules: { visible: urgent, required: urgent },
        },
      ],
    },
    {
      id: 'page-supplier',
      label: 'Nhà cung cấp',
      elements: [
        {
          id: 'supplier',
          type: 'select',
          key: 'supplier',
          label: 'Nhà cung cấp',
          options: { source: 'catalog', catalog: 'suppliers', fill: [{ field: 'phone', from: 'phone' }] },
          layout: half,
          validation: { required: true },
        },
        {
          id: 'phone',
          type: 'textfield',
          subtype: 'phone',
          key: 'phone',
          label: 'Điện thoại',
          helperText: 'Tự điền khi chọn nhà cung cấp',
          layout: half,
        },
        {
          id: 'payment',
          type: 'radio',
          key: 'payment',
          label: 'Thanh toán',
          defaultValue: 'transfer',
          options: {
            source: 'static',
            items: [
              { value: 'transfer', label: 'Chuyển khoản' },
              { value: 'cash', label: 'Tiền mặt' },
            ],
          },
        },
        { id: 'quotes', type: 'upload', key: 'quotes', label: 'Báo giá', maxFiles: 3 },
        { id: 'send', type: 'button', label: 'Gửi yêu cầu', icon: 'send', action: 'submit' },
      ],
    },
  ],
};
const contact: SdFormGenericSchema = {
  pages: [
    {
      id: 'page-contact',
      elements: [
        { id: 'h', type: 'heading', text: 'Liên hệ', level: 2 },
        {
          id: 'name',
          type: 'textfield',
          key: 'name',
          label: 'Họ tên',
          layout: half,
          validation: { required: true },
        },
        { id: 'email', type: 'textfield', subtype: 'email', key: 'email', label: 'Email', layout: half },
        { id: 'note', type: 'textarea', key: 'note', label: 'Lời nhắn' },
        { id: 'send', type: 'button', label: 'Gửi', action: 'submit', align: 'end' },
      ],
    },
  ],
};
const samples = { request, contact, none: { pages: [] } } satisfies Record<string, SdFormGenericSchema>;
type Sample = keyof typeof samples;
const names: Record<Sample, string> = { request: 'Yêu cầu mua', contact: 'Liên hệ', none: 'Trống' };

export function BuilderPage() {
  const [sample, setSample] = useState<Sample>('request');
  const [schema, setSchema] = useState<SdFormGenericSchema>(request);
  const [changes, setChanges] = useState(0);
  const start = (next: Sample) => {
    setSample(next);
    setSchema(samples[next]);
    setChanges(0);
  };
  const fields = schema.pages.reduce((sum, page) => sum + page.elements.length, 0);
  return (
    <>
      <Playground
        wide
        code={`<SD_FORM_GENERIC_CONFIGURATION value={config}>
  <div style={{ height: 720 }}>
    <SdFormBuilder schema={schema} onSchemaChange={setSchema} />
  </div>
</SD_FORM_GENERIC_CONFIGURATION>`}
        feedback={`${schema.pages.length} trang · ${fields} phần tử · onSchemaChange × ${changes}`}
        onReset={() => start('request')}
        controls={
          <Choice
            label="Biểu mẫu"
            labels={names}
            values={['request', 'contact', 'none'] as const}
            value={sample}
            set={start}
          />
        }
      >
        <SdServicesProvider>
          <SD_FORM_GENERIC_CONFIGURATION value={config}>
            <div style={{ width: '100%', height: 720 }}>
              <SdFormBuilder
                schema={schema}
                onSchemaChange={(next) => {
                  setSchema(next);
                  setChanges((count) => count + 1);
                }}
              />
            </div>
          </SD_FORM_GENERIC_CONFIGURATION>
        </SdServicesProvider>
      </Playground>
      <Reference name="SdFormBuilder" path="components/form-generic" />
    </>
  );
}

export function RenderPage() {
  const [sample, setSample] = useState<'request' | 'contact'>('request');
  const [value, setValue] = useState<Record<string, unknown>>({});
  const [viewed, setViewed] = useState(false);
  const [last, setLast] = useState('Chưa gửi');
  const form = useRef<SdFormRenderRef>(null);
  const start = (next: 'request' | 'contact') => {
    setSample(next);
    setValue({});
    setLast('Chưa gửi');
  };
  return (
    <>
      <Playground
        wide
        code={`<SD_FORM_GENERIC_CONFIGURATION value={config}>
  <SdFormRender ref={form} schema={schema} value={value} onValueChange={setValue}${viewed ? ' viewed' : ''} onAction={save} />
</SD_FORM_GENERIC_CONFIGURATION>`}
        feedback={last}
        onReset={() => {
          start('request');
          setViewed(false);
        }}
        controls={
          <>
            <Choice
              label="Biểu mẫu"
              labels={{ request: names.request, contact: names.contact }}
              values={['request', 'contact'] as const}
              value={sample}
              set={start}
            />
            <Toggle label="Chỉ xem" value={viewed} set={setViewed} />
          </>
        }
      >
        <SdUploadFileProvider
          configuration={{
            upload: async (files) => files.map(({ name }) => name),
          }}
        >
          <SD_FORM_GENERIC_CONFIGURATION value={config}>
            <div style={{ width: '100%', maxWidth: 880 }}>
              <SdFormRender
                key={sample}
                ref={form}
                schema={samples[sample]}
                value={value}
                viewed={viewed}
                variables={{ department: 'Kế toán' }}
                onValueChange={setValue}
                onAction={({ action, messages }) =>
                  setLast(
                    action === 'submit'
                      ? 'Đã gửi' + (messages?.warning.length ? `, ${messages.warning.length} cảnh báo` : '')
                      : action,
                  )
                }
              />
            </div>
          </SD_FORM_GENERIC_CONFIGURATION>
        </SdUploadFileProvider>
      </Playground>
      <Reference name="SdFormRender" path="components/form-generic" />
    </>
  );
}
