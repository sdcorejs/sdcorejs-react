// The pages about paper: codes to scan and sheets to print.
import { useState } from 'react';
import { SD_BARCODE_ENCODER, SdBarcode, type SdBarcodeFormat } from '@sdcorejs/react/components/barcode';
import { SdPrintSheet, type SdPaperId } from '@sdcorejs/react/components/print-sheet';
import { SdInput } from '@sdcorejs/react/forms/input';
import { qrEncoder } from './qr';
import { Choice, Playground, Reference, Toggle } from './ui';

const formats = ['code_128', 'ean_13', 'qr_code'] as const satisfies readonly SdBarcodeFormat[];
const formatNames = { code_128: 'Code 128', ean_13: 'EAN-13', qr_code: 'QR' };
const values = { code_128: 'SO-1042', ean_13: '893850527012', qr_code: 'https://sdcorejs.com' };

export function BarcodePage() {
  const [format, setFormat] = useState<SdBarcodeFormat>('code_128');
  const [value, setValue] = useState<string>(values.code_128);
  const [text, setText] = useState(true);
  const [message, report] = useState('Chưa có lỗi');
  const choose = (next: SdBarcodeFormat) => {
    setFormat(next);
    setValue(values[next]);
    report('Chưa có lỗi');
  };
  return (
    <>
      <Playground
        code={`<SdBarcode
  value="${value}"${format === 'code_128' ? '' : `\n  format="${format}"`}${text ? '' : '\n  showText={false}'}
  onError={({ message }) => report(message)}
/>`}
        feedback={message}
        onReset={() => {
          choose('code_128');
          setText(true);
        }}
        controls={
          <>
            <Choice label="Loại mã" labels={formatNames} values={formats} value={format} set={choose} />
            <SdInput label="Giá trị" model={value} onModelChange={(next) => setValue(next ?? '')} />
            <Toggle label="Hiện giá trị dưới mã" value={text} set={setText} />
          </>
        }
      >
        <SD_BARCODE_ENCODER value={qrEncoder}>
          <SdBarcode
            value={value}
            format={format}
            showText={text}
            onError={(error) => report(error.message)}
          />
        </SD_BARCODE_ENCODER>
      </Playground>
      <Reference name="SdBarcode" path="components/barcode" />
    </>
  );
}

interface Parcel {
  code: string;
  goods: string;
  customer: string;
  address: string;
}
const parcels: Parcel[] = [
  {
    code: 'SO-1042',
    goods: 'Bàn ăn gỗ sồi 6 ghế',
    customer: 'Trần Thu Hà',
    address: '12 Nguyễn Trãi, Thanh Xuân, Hà Nội',
  },
  {
    code: 'SO-1045',
    goods: 'Tủ áo bốn cánh',
    customer: 'Lê Minh Quân',
    address: '88 Lê Lợi, Quận 1, TP. Hồ Chí Minh',
  },
  {
    code: 'SO-1046',
    goods: 'Kệ sách treo tường',
    customer: 'Quán cà phê Hiên Nhà',
    address: '5 Trần Phú, Hải Châu, Đà Nẵng',
  },
];
function Label({ parcel, onInvalid }: { parcel: Parcel; onInvalid: (message: string) => void }) {
  return (
    <div className="parcel-label">
      <strong>{parcel.customer}</strong>
      <span>{parcel.address}</span>
      <SdBarcode value={parcel.code} height={32} onError={(error) => onInvalid(error.message)} />
      <span>{parcel.goods}</span>
    </div>
  );
}
const labelPapers: SdPaperId[] = ['a4-3x8', 'label-100x150'];

export function PrintSheetPage() {
  const [kind, setKind] = useState<'labels' | 'receipt'>('labels');
  const [broken, setBroken] = useState(false);
  const [message, report] = useState('Chưa in lần nào');
  const events = {
    onAfterPrint: () => report('Hộp thoại in đã đóng'),
    onError: ({ index, message: reason }: { index: number; message: string }) =>
      report(`Tem số ${index + 1} bị lỗi: ${reason}`),
  };
  const items = broken
    ? parcels.map((parcel, i) => (i === 1 ? { ...parcel, code: 'SO-1045ệ' } : parcel))
    : parcels;
  return (
    <>
      <Playground
        wide
        code={
          kind === 'labels'
            ? `<SdPrintSheet
  paper="a4-3x8"
  papers={['a4-3x8', 'label-100x150']}
  items={parcels}
  renderLabel={({ item, fail }) => <Label parcel={item} onInvalid={fail} />}
/>`
            : `<SdPrintSheet paper="A5" papers={['A5', 'A4']}>
  <h1>Phiếu thu</h1>
  …
</SdPrintSheet>`
        }
        feedback={message}
        onReset={() => {
          setKind('labels');
          setBroken(false);
          report('Chưa in lần nào');
        }}
        controls={
          <>
            <Choice
              label="In gì"
              labels={{ labels: 'Tem dán kiện', receipt: 'Phiếu thu' }}
              values={['labels', 'receipt'] as const}
              value={kind}
              set={setKind}
            />
            {kind === 'labels' && <Toggle label="Một mã sai" value={broken} set={setBroken} />}
          </>
        }
      >
        <div className="print-frame">
          {kind === 'labels' ? (
            <SdPrintSheet
              key="labels"
              autoId="labels"
              style={{ height: '100%' }}
              paper="a4-3x8"
              papers={labelPapers}
              items={items}
              renderLabel={({ item, fail }) => <Label parcel={item} onInvalid={fail} />}
              {...events}
            />
          ) : (
            <SdPrintSheet
              key="receipt"
              autoId="receipt"
              style={{ height: '100%' }}
              paper="A5"
              papers={['A5', 'A4']}
              {...events}
            >
              <div className="receipt">
                <h2>Phiếu thu PT-0001</h2>
                <p>Đã nhận 12.500.000 ₫ của Trần Thu Hà cho đơn SO-1042.</p>
                <table>
                  <thead>
                    <tr>
                      <th>Hàng</th>
                      <th>Số lượng</th>
                      <th>Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Bàn ăn gỗ sồi 6 ghế</td>
                      <td>1</td>
                      <td>24.000.000 ₫</td>
                    </tr>
                    <tr>
                      <td>Phí lắp đặt</td>
                      <td>1</td>
                      <td>1.000.000 ₫</td>
                    </tr>
                  </tbody>
                </table>
                <SdBarcode value="SO-1042" />
              </div>
            </SdPrintSheet>
          )}
        </div>
      </Playground>
      <Reference name="SdPrintSheet" path="components/print-sheet" />
    </>
  );
}
