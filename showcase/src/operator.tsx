import { useState } from 'react';
import {
  SdOperator,
  SdOperatorGroup,
  SdInput,
  SdInputNumber,
  SdDate,
  SdDateRange,
  type SdDateRangeModelValue,
  SdSelect,
  type SdSelectValue,
} from '@sdcorejs/react';
import type { Operator } from '@sdcorejs/utils/models';
import { Playground, Reference, Snippet, Toggle } from './ui';
const options: Operator[] = ['CONTAIN', 'START_WITH', 'EQUAL', 'NULL', 'NOT_NULL'];
export default function OperatorDemo() {
  const [value, setValue] = useState<string | null>('Hà Nội');
  const [op, change] = useState<Operator | undefined>('CONTAIN');
  const [inline, setInline] = useState(false);
  const [amount, setAmount] = useState<number | null>(0);
  const [amountOperator, setAmountOperator] = useState<Operator | undefined>('EQUAL');
  const [region, setRegion] = useState<SdSelectValue>(0);
  const [regionOperator, setRegionOperator] = useState<Operator | undefined>('EQUAL');
  const [day, setDay] = useState<string | null>('2026/03/07');
  const [dateOperator, setDateOperator] = useState<Operator | undefined>('EQUAL');
  const [period, setPeriod] = useState<SdDateRangeModelValue>({ from: '2026/03/07', to: '2026/03/09' });
  const [periodOperator, setPeriodOperator] = useState<Operator | undefined>('BETWEEN');
  const [showCode, codes] = useState(false),
    [disabled, toggle] = useState(false);
  const code = `const operators = ${JSON.stringify(options)} as const;
const [operator, setOperator] = useState<Operator | undefined>('CONTAIN');
const [value, setValue] = useState<string | null>('Hà Nội');

<SdInput label="Địa chỉ" autoId="address" operators={operators}${inline ? ' viewed="inline"' : ''}
  operator={operator} onOperatorChange={setOperator}
  disabled={${disabled}} model={value} onModelChange={setValue} />`;
  return (
    <>
      <Playground
        code={code}
        feedback={
          <>
            operator = {op} · model = {JSON.stringify(value)}
          </>
        }
        onReset={() => {
          codes(false);
          toggle(false);
          setInline(false);
          change('CONTAIN');
          setValue('Hà Nội');
          setAmount(0);
          setAmountOperator('EQUAL');
          setRegion(0);
          setRegionOperator('EQUAL');
          setDay('2026/03/07');
          setDateOperator('EQUAL');
          setPeriod({ from: '2026/03/07', to: '2026/03/09' });
          setPeriodOperator('BETWEEN');
        }}
        controls={
          <>
            <Toggle label="Sửa trực tiếp" value={inline} set={setInline} />
            <Toggle label="disabled" value={disabled} set={toggle} />
            <Toggle label="showCode" value={showCode} set={codes} />
          </>
        }
      >
        <div className="input-example">
          <SdInput
            label="Địa chỉ"
            autoId="address"
            viewed={inline ? 'inline' : false}
            operators={options}
            operator={op}
            onOperatorChange={change}
            model={value}
            onModelChange={setValue}
            disabled={disabled}
            clearable
          />
        </div>
      </Playground>
      <p>
        Bật “Sửa trực tiếp” và chọn “Trống” để xóa địa chỉ. Khi ô bị khóa, nút điều kiện vẫn dùng được. Chọn
        “Bằng” để tiếp tục nhập.
      </p>
      <h2>Điều kiện độc lập</h2>
      <div className="example">
        <SdOperator
          operators={options}
          showCode={showCode}
          disabled={disabled}
          model={op}
          onModelChange={change}
        />
        <code>{op}</code>
      </div>
      <p>
        Nhấn Alt + ↓ để chọn hoặc Escape để đóng. Khi chọn “Trống” trong ô địa chỉ, ô được xóa và khóa cho đến
        khi chọn điều kiện cần dữ liệu. Nút riêng bên dưới chỉ đổi điều kiện.
      </p>
      <section aria-label="Điều kiện dạng nút">
        <h2>Khi có đủ chỗ</h2>
        <p>
          <code>SdOperatorGroup</code> bày sẵn mọi điều kiện, hợp với một bảng chọn trên điện thoại. Phím mũi
          tên đổi điều kiện.
        </p>
        <div className="example">
          <SdOperatorGroup
            label="Điều kiện"
            autoId="address-condition"
            operators={options}
            disabled={disabled}
            model={op}
            onModelChange={change}
          />
        </div>
        <Snippet
          code={`<SdOperatorGroup label="Điều kiện" operators={operators} model={operator} onModelChange={setOperator} />`}
        />
      </section>
      <section aria-label="Bộ lọc vùng">
        <h2>Điều kiện cho danh sách</h2>
        <p>
          Chọn “Khác” để giữ nguyên vùng. Chọn “Trống” để bỏ vùng và khóa danh sách. Chọn “Bằng” để nhập lại.
        </p>
        <div className="input-example">
          <SdSelect
            label="Vùng giao hàng"
            items={[
              { code: 0, name: 'Nội thành' },
              { code: 1, name: 'Ngoại thành' },
            ]}
            valueField="code"
            displayField="name"
            operators={['EQUAL', 'NOT_EQUAL', 'NULL', 'NOT_NULL']}
            operator={regionOperator}
            onOperatorChange={setRegionOperator}
            model={region}
            onModelChange={setRegion}
            disabled={disabled}
          />
          <output>
            {regionOperator} · model = {JSON.stringify(region)}
          </output>
        </div>
      </section>
      <section aria-label="Bộ lọc ngày">
        <h2>Điều kiện cho ngày bàn giao</h2>
        <p>
          Chọn “Trống” để tìm đơn chưa có ngày bàn giao. Để chọn ngày cụ thể, chuyển về “Bằng” rồi nhấn Enter
          để mở lịch.
        </p>
        <div className="input-example">
          <SdDate
            label="Ngày bàn giao"
            autoId="delivery"
            viewed="inline"
            operators={['EQUAL', 'NOT_EQUAL', 'NULL', 'NOT_NULL']}
            operator={dateOperator}
            onOperatorChange={setDateOperator}
            model={day}
            onModelChange={setDay}
            disabled={disabled}
            clearable
          />
          <output>
            {dateOperator} · model = {JSON.stringify(day)}
          </output>
        </div>
      </section>
      <section aria-label="Bộ lọc khoảng ngày">
        <h2>Điều kiện cho kỳ báo cáo</h2>
        <p>
          Chọn “Trong khoảng” để nhập hai ngày. Chọn “Trống” để xóa cả hai và tìm báo cáo chưa xác định kỳ.
        </p>
        <div className="input-example">
          <SdDateRange
            label="Kỳ báo cáo"
            autoId="period"
            disabled={disabled}
            operators={['BETWEEN', 'NULL', 'NOT_NULL']}
            operator={periodOperator}
            onOperatorChange={setPeriodOperator}
            model={period}
            onModelChange={setPeriod}
          />
          <output>
            {periodOperator} · model = {JSON.stringify(period)}
          </output>
        </div>
      </section>
      <section aria-label="Bộ lọc số tiền">
        <h2>Điều kiện cho số tiền</h2>
        <p>
          Giá trị 0 vẫn là một số. Chọn “Lớn hơn” để giữ mốc 0 hoặc “Trống” để lọc các dòng chưa có số tiền.
        </p>
        <div className="input-example">
          <SdInputNumber
            label="Số tiền"
            autoId="amount"
            clearable
            name="amount"
            model={amount}
            onModelChange={setAmount}
            disabled={disabled}
            operators={['EQUAL', 'GREATER_THAN', 'NULL', 'NOT_NULL']}
            operator={amountOperator}
            onOperatorChange={setAmountOperator}
          />
          <output>
            {amountOperator} · model = {JSON.stringify(amount)}
          </output>
        </div>
      </section>
      <Reference name="SdOperator" path="components/operator" />
    </>
  );
}
