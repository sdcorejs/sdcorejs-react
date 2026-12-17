import { useState } from 'react';
import { SdButton } from '@sdcorejs/react';
import { useSdExcel, type SdExcelResult, type SdExcelTemplateColumn } from '@sdcorejs/react/services/excel';
import { Playground, Snippet } from './ui';

const columns: SdExcelTemplateColumn[] = [
  { field: 'code', title: 'Mã hàng', required: true, width: '120px' },
  { field: 'name', title: 'Tên hàng', required: true, width: '240px' },
  { field: 'unit', title: 'Đơn vị', description: 'Chọn mã ở sheet Đơn vị' },
  { field: 'price', title: 'Đơn giá', numFmt: '#,##0' },
  { field: 'from', title: 'Áp dụng từ', numFmt: 'dd/mm/yyyy' },
];
const items = [
  { code: 'SP-01', name: 'Gạo ST25', unit: 'kg', price: 38000, from: new Date(Date.UTC(2026, 11, 1)) },
  {
    code: 'SP-02',
    name: 'Nước mắm Phú Quốc',
    unit: 'chai',
    price: 125000,
    from: new Date(Date.UTC(2026, 11, 15)),
  },
];
const sheets = [
  {
    name: 'Đơn vị',
    headers: [
      { value: 'id', display: 'Mã' },
      { value: 'name', display: 'Tên' },
    ],
    items: [
      { id: 'kg', name: 'Kilôgam' },
      { id: 'chai', name: 'Chai' },
    ],
  },
];

export default function ExcelDemo() {
  const excel = useSdExcel();
  const [result, show] = useState<SdExcelResult>();
  const [message, report] = useState('');
  const run = (task: Promise<unknown>, done: string) =>
    task.then(
      () => report(done),
      (error: unknown) => report(error instanceof Error ? error.message : 'Không thực hiện được'),
    );
  return (
    <>
      <Playground
        code={`const excel = useSdExcel();

await excel.generateTemplate({ fileName: 'mau-hang-hoa.xlsx', columns, sheets });
await excel.export({ fileName: 'hang-hoa.xlsx', columns, items });
await excel.exportCSV({ fileName: 'hang-hoa', columns, items });

const { items, file } = await excel.upload();
if (file) importProducts(items.slice(2)); // bỏ dòng tiêu đề và dòng ghi chú của tệp mẫu`}
        onReset={() => {
          show(undefined);
          report('');
        }}
        feedback={message}
        controls={
          <p className="note">
            Chữ bắt đầu bằng dấu <code>=</code>, <code>+</code>, <code>-</code> hoặc <code>@</code> được giữ
            là chữ, nên tệp không chạy công thức lấy từ dữ liệu.
          </p>
        }
      >
        <div className="demo-stack">
          <div className="demo-row">
            <SdButton
              type="fill"
              color="primary"
              title="Xuất Excel"
              onClick={() =>
                void run(excel.export({ fileName: 'hang-hoa.xlsx', columns, items }), 'Đã tải hang-hoa.xlsx')
              }
            />
            <SdButton
              title="Xuất CSV"
              onClick={() =>
                void run(excel.exportCSV({ fileName: 'hang-hoa', columns, items }), 'Đã tải tệp CSV')
              }
            />
            <SdButton
              title="Tải tệp mẫu"
              onClick={() =>
                void run(
                  excel.generateTemplate({ fileName: 'mau-hang-hoa.xlsx', columns, sheets }),
                  'Đã tải mau-hang-hoa.xlsx',
                )
              }
            />
            <SdButton
              title="Đọc tệp Excel"
              onClick={() =>
                void excel.upload().then(
                  (next) => {
                    if (!next.file) return report('Chưa chọn tệp');
                    show(next);
                    report(`Đọc được ${next.items.length} dòng từ ${next.file.name}`);
                  },
                  (error: unknown) => report(error instanceof Error ? error.message : 'Không đọc được tệp'),
                )
              }
            />
          </div>
          {result && (
            <pre className="demo-output" tabIndex={0} aria-label="Dữ liệu đọc được">
              {JSON.stringify(result.items, null, 2)}
            </pre>
          )}
        </div>
      </Playground>
      <h2>Cài đặt</h2>
      <p>
        Gói <code>exceljs</code> chỉ cần khi ứng dụng dùng Excel. Trình duyệt chỉ tải gói này ở lần xuất hoặc
        đọc tệp đầu tiên.
      </p>
      <Snippet code="npm install exceljs@npm:exceljs-lts@4.5.6" />
      <h2>Import</h2>
      <Snippet code={`import { useSdExcel } from '@sdcorejs/react/services/excel';`} />
    </>
  );
}
