import { useState } from 'react';
import { SdOperator, SdInput } from '@sdcorejs/react';
import type { Operator } from '@sdcorejs/utils/models';
import { Playground, Reference, Toggle } from './ui';
const options: Operator[] = ['CONTAIN', 'START_WITH', 'EQUAL', 'NULL', 'NOT_NULL'];
export default function OperatorDemo() {
  const [value, setValue] = useState<string | null>('Hà Nội');
  const [op, change] = useState<Operator | undefined>('CONTAIN');
  const [showCode, codes] = useState(false),
    [disabled, toggle] = useState(false);
  const code = `const operators = ${JSON.stringify(options)} as const;
const [operator, setOperator] = useState<Operator | undefined>('CONTAIN');
const [value, setValue] = useState<string | null>('Hà Nội');

<SdInput label="Địa chỉ" operators={operators}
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
          change('CONTAIN');
          setValue('Hà Nội');
        }}
        controls={
          <>
            <Toggle label="disabled" value={disabled} set={toggle} />
            <Toggle label="showCode" value={showCode} set={codes} />
          </>
        }
      >
        <div className="input-example">
          <SdInput
            label="Địa chỉ"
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
      <Reference name="SdOperator" path="components/operator" />
    </>
  );
}
