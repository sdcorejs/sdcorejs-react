import { useState, type ReactNode } from 'react';
import { IconSquarePen } from './icons.js';
import {
  SdCheckbox,
  SdButton,
  useSdForm,
  sdFormControlState,
  type SdFormControlSnapshot,
  SdRadio,
  SdSegmented,
  SdSwitch,
  type SdRadioValue,
  type SdSegmentedModel,
} from '@sdcorejs/react';
import { Playground, Reference, Toggle } from './ui';

type Settings<T> = { model: T; onModelChange: (next: T) => void; disabled: boolean; name: string };
export function field<T>(
  path: string,
  name: string,
  description: string,
  initial: T,
  jsx: string,
  render: (settings: Settings<T>) => ReactNode,
  initialType: string,
  detail?: ReactNode,
) {
  function Example() {
    const [model, setModel] = useState<T>(() => initial);
    const [disabled, disable] = useState(false);
    const [revision, reset] = useState(0);
    const [events, count] = useState(0);
    const change = (next: T) => {
      setModel(() => next);
      count((n) => n + 1);
    };
    const code = `import { useState } from 'react';
import { ${name}${initialType.startsWith('Sd') ? ', type ' + initialType.split(/[<[]/)[0] : ''} } from '@sdcorejs/react/forms/${path}';

export function Example() {
  const [model, setModel] = useState<${initialType}>(${JSON.stringify(initial)});
  return <${name}
    name="${path}" ${jsx}
    disabled={${disabled}}
    model={model}
    onModelChange={setModel}
  />;
}`;
    return (
      <>
        <Playground
          code={code}
          onReset={() => {
            disable(false);
            setModel(() => initial);
            count(0);
            reset((v) => v + 1);
          }}
          controls={
            <>
              <Toggle label="disabled" value={disabled} set={disable} />
              <p>Thay đổi giá trị để xem số lần nhận sự kiện.</p>
            </>
          }
          feedback={
            <>
              model = {JSON.stringify(model) ?? 'undefined'} · onModelChange × {events}
            </>
          }
        >
          <div key={revision} className="input-example">
            {render({ model, onModelChange: change, disabled, name: path })}
          </div>
        </Playground>
        {detail}
        <Reference name={name} path={'forms/' + path}>
          <p className="note">
            Trong Angular, <code>[(model)]</code> liên kết hai chiều. Với React, truyền giá trị qua{' '}
            <code>model</code> và lưu giá trị mới trong <code>onModelChange</code>. Khi có <code>form</code>,
            dùng <code>name</code> duy nhất cho từng trường.
          </p>
        </Reference>
      </>
    );
  }
  return { path, name, description, group: 'Biểu mẫu', icon: IconSquarePen, example: Example };
}
const channels = [
  { id: 0, name: 'Email' },
  { id: 1, name: 'SMS' },
];
const views = [
  { value: 'day', label: 'Ngày' },
  { value: 'week', label: 'Tuần' },
  { value: 'month', label: 'Tháng' },
];
const sizes = [
  { value: 'sm', label: 'Nhỏ' },
  { value: 'md', label: 'Vừa' },
  { value: 'lg', label: 'Lớn' },
] as const;

function Confirmation() {
  const form = useSdForm();
  const [size, resize] = useState<'sm' | 'md' | 'lg'>('md');
  const [snapshot, read] = useState<SdFormControlSnapshot<unknown>>();
  const [confirmed, setConfirmed] = useState(false);
  const [changes, count] = useState(0);
  return (
    <section aria-label="Xác nhận thông tin">
      <h2>Xác nhận thông tin</h2>
      <p>Nhấn Kiểm tra khi ô còn trống để xem thông báo. Đổi kích thước để thử lại với cùng lựa chọn.</p>
      <div className="input-example">
        <SdSegmented
          label="Kích thước"
          size="sm"
          model={size}
          items={sizes}
          onModelChange={(next) => {
            if (typeof next === 'string') resize(next);
          }}
        />
        <SdCheckbox
          label="Tôi đã kiểm tra thông tin"
          name="confirmed"
          form={form}
          size={size}
          color="success"
          autoId="confirm"
          viewed="inline"
          model={confirmed}
          inlineError={confirmed ? null : 'Vui lòng xác nhận thông tin.'}
          onModelChange={(next) => {
            read(undefined);
            setConfirmed(Boolean(next));
          }}
          onSdChange={() => count((n) => n + 1)}
        />
        <div className="button-row">
          <SdButton
            title="Kiểm tra"
            size="sm"
            type="outline"
            onClick={() => {
              read(undefined);
              form.markAllAsTouched();
            }}
          />
          <SdButton
            title="Đọc trạng thái"
            type="outline"
            size="sm"
            onClick={() => read(sdFormControlState(form.get('confirmed')))}
          />
          <SdButton
            title="Đặt lại xác nhận"
            size="sm"
            type="light"
            onClick={() => {
              form.reset();
              setConfirmed(false);
              read(undefined);
              count(0);
            }}
          />
        </div>
        <output>
          model = {String(confirmed)} · onSdChange × {changes}
        </output>
      </div>
      {snapshot && (
        <p>
          Giá trị <code>{String(snapshot.value)}</code> · touched = {String(snapshot.touched)} · invalid ={' '}
          {String(snapshot.invalid)}
        </p>
      )}
      <p>
        Nhấn Đọc trạng thái trước và sau khi kiểm tra. <code>sdFormControlState</code> chỉ báo lỗi khi người
        dùng đã chạm hoặc sửa trường. Khi gửi, dùng <code>form.valid</code> để kiểm tra toàn bộ biểu mẫu.
      </p>
    </section>
  );
}
const notificationOptions = [
  { key: 0, title: 'Ngay khi có tin' },
  { key: false, title: 'Tạm dừng' },
  { key: 'weekly', title: 'Tổng hợp mỗi tuần' },
] as const;

function NotificationSchedule() {
  const form = useSdForm();
  const [mode, change] = useState<SdRadioValue>(null);
  const [disabled, lock] = useState(false);
  const [selection, record] = useState('Chưa chọn');
  const [changes, count] = useState(0);
  return (
    <section aria-label="Lịch nhận tin">
      <h2>Lịch nhận tin</h2>
      <p>
        Nhấn Kiểm tra khi chưa chọn. Dùng phím mũi tên để chuyển lựa chọn. Cả <code>0</code> và{' '}
        <code>false</code> đều là giá trị hợp lệ.
      </p>
      <div className="input-example">
        <SdRadio
          name="frequency"
          autoId="frequency"
          form={form}
          viewed="inline"
          label="Tần suất"
          display="column"
          items={notificationOptions}
          valueField="key"
          displayField="title"
          required=""
          disabled={disabled ? 'true' : 'false'}
          model={mode}
          onModelChange={change}
          onSdChange={() => count((n) => n + 1)}
          onSelection={({ item }) => record(item?.title ?? 'Chưa chọn')}
        />
        <div className="button-row">
          <SdButton title="Kiểm tra" type="outline" onClick={() => form.markAllAsTouched()} />
          <Toggle label="Khóa lựa chọn" value={disabled} set={lock} />
          <SdButton
            title="Chọn lại"
            onClick={() => {
              form.reset();
              change(null);
              record('Chưa chọn');
              count(0);
              lock(false);
            }}
          />
        </div>
        <output>
          {selection} · model = {JSON.stringify(mode)} · onSdChange × {changes}
        </output>
      </div>
      <p>
        Khi khóa, nhóm chuyển thành văn bản và biểu mẫu tạm bỏ qua trường này. Mở khóa để chỉnh sửa lựa chọn
        cũ.
      </p>
    </section>
  );
}
const months = Array.from({ length: 12 }, (_, index) => ({
  value: index + 1,
  label: `Tháng ${index + 1}`,
  disabled: index === 1,
}));

function ReportingMonths() {
  const [selected, choose] = useState<SdSegmentedModel<number>>([1]);
  return (
    <section aria-label="Chọn nhiều tháng">
      <h2>Chọn nhiều tháng</h2>
      <p>Dùng phím mũi tên để di chuyển và phím cách để chọn hoặc bỏ chọn. Tháng 2 đã khóa.</p>
      <div className="input-example">
        <SdSegmented<number>
          label="Tháng báo cáo"
          items={months}
          type="fill"
          option={{ multiple: true }}
          model={selected}
          onModelChange={choose}
        />
        <output>model = {JSON.stringify(selected)}</output>
      </div>
    </section>
  );
}

export const choices = [
  field<unknown>(
    'checkbox',
    'SdCheckbox',
    'Đánh dấu một lựa chọn và nhận giá trị boolean.',
    false,
    'label="Nhận bản tin"',
    (p) => <SdCheckbox {...p} label="Nhận bản tin" />,
    'unknown',
    <Confirmation />,
  ),
  field<boolean | null | undefined>(
    'switch',
    'SdSwitch',
    'Bật hoặc tắt một tùy chọn có hiệu lực ngay.',
    true,
    'label="Thông báo"',
    (p) => <SdSwitch {...p} label="Thông báo" />,
    'boolean | null | undefined',
  ),
  field<SdRadioValue>(
    'radio',
    'SdRadio',
    'Chọn một kênh liên lạc. Giá trị 0 vẫn là một lựa chọn hợp lệ.',
    0,
    `label="Kênh liên lạc"
    valueField="id" displayField="name" items={${JSON.stringify(channels)}}`,
    (p) => <SdRadio {...p} label="Kênh liên lạc" items={channels} valueField="id" displayField="name" />,
    'SdRadioValue',
    <NotificationSchedule />,
  ),
  field<SdSegmentedModel>(
    'segmented',
    'SdSegmented',
    'Chuyển khoảng thời gian bằng chuột hoặc phím mũi tên.',
    'week',
    `label="Khoảng thời gian"
    items={${JSON.stringify(views)}}`,
    (p) => <SdSegmented {...p} label="Khoảng thời gian" items={views} />,
    'SdSegmentedModel',
    <ReportingMonths />,
  ),
];
