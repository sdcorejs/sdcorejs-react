import { useState } from 'react';
import type { SdSearch, SdSelectFooterActionWhenFn } from '@sdcorejs/react/forms/select';
import {
  useSdForm,
  SdCoreProvider,
  SdSearchField,
  SdButton,
  SdSelectFooterAction,
  SdScanInput,
  SdChipCalendar,
  type SdChipCalendarModel,
  SdChip,
  type SdChipValue,
  SdAutocomplete,
  SdSelect,
  SdTreeSelect,
  type SdTreeSelectModel,
  SdInputColor,
  SdInputNumber,
  SdTextarea,
  SdTime,
  SdDate,
  SdDateRange,
  SdDatetime,
  type SdDatetimeModelValue,
  type SdDateRangeModelValue,
  type SdDateModelValue,
  SdTimeRange,
  type SdTimeModelValue,
  type SdTimeRangeModelValue,
  type SdSelectValue,
} from '@sdcorejs/react';
import { departments } from './departments';
import { field } from './fields';
const cities = [
  { id: 0, name: 'Đà Nẵng' },
  { id: 1, name: 'Hà Nội' },
  { id: 2, name: 'Huế' },
];
const cityProps = `label="Thành phố" items={${JSON.stringify(cities)}}
    valueField="id" displayField="name"`;
const warehouses = [
  { id: 0, name: 'Kho phía Bắc' },
  { id: 1, name: 'Kho phía Nam' },
];
const loadWarehouse: SdSearch<(typeof warehouses)[number]> = async ({ type, searchText }) => {
  if (type === 'VALUE') return [];
  const query = searchText?.trim().toLocaleLowerCase('vi') ?? '';
  return warehouses.filter((row) => row.name.toLocaleLowerCase('vi').includes(query));
};
const canListWarehouses: SdSelectFooterActionWhenFn<(typeof warehouses)[number]> = async ({
  filteredItems,
}) => filteredItems.length > 0;
function failingWarehouseLookup(): typeof loadWarehouse {
  let firstSearch = true;
  return async (request) => {
    if (firstSearch && request.type === 'SEARCH') {
      firstSearch = false;
      throw new Error('Simulated warehouse lookup failure');
    }
    return loadWarehouse(request);
  };
}

function InlineBudget() {
  const [amount, setAmount] = useState<number | null>(123456);
  const [edits, count] = useState(0);
  return (
    <section aria-label="Nhập dự toán">
      <h2>Dán số theo hai định dạng</h2>
      <p>
        Chọn toàn bộ số trong ô rồi dán <code>1,234.567</code> hoặc <code>1.234,567</code>. Cả hai cách đều
        cho kết quả <code>1.234,56</code>. Ô chỉ giữ hai chữ số sau dấu phẩy và bỏ phần dư mà không làm tròn.
      </p>
      <div className="input-example">
        <SdInputNumber
          name="budget"
          label="Dự toán"
          format="1.234.567,89"
          precision={2}
          viewed="inline"
          clearable
          blurOnEnter
          model={amount}
          onModelChange={setAmount}
          onSdChange={() => count((n) => n + 1)}
        />
        <output>
          model = {JSON.stringify(amount)} · onSdChange × {edits}
        </output>
      </div>
      <p>
        Thử thay vài chữ số ở giữa rồi nhấn Enter. Dấu phân nhóm tự điều chỉnh và con trỏ ở ngay sau phần vừa
        nhập.
      </p>
    </section>
  );
}

function InlineAccent() {
  const [model, write] = useState<string | null>('#1565C080');
  const [edits, count] = useState(0);
  return (
    <section aria-label="Màu nhãn">
      <h2>Màu có độ trong suốt</h2>
      <p>
        Nhập <code>#1565C080</code> để giữ độ trong suốt. Hai ký tự cuối biểu thị độ đục. Chọn màu từ bảng màu
        sẽ thay giá trị bằng mã RGB sáu chữ số.
      </p>
      <div className="input-example">
        <SdInputColor
          name="accent"
          label="Màu nhãn"
          autoId="accent"
          viewed="inline"
          clearable
          model={model}
          onModelChange={write}
          onSdChange={() => count((n) => n + 1)}
        />
        <output>
          model = {JSON.stringify(model)} · onSdChange × {edits}
        </output>
      </div>
      <p>
        Ô kẻ caro cho biết giá trị trống hoặc sai định dạng. Thử <code>#fff</code> rồi nhập{' '}
        <code>#11223300</code> để so sánh với màu trong suốt hoàn toàn.
      </p>
    </section>
  );
}

function InlineDelivery({ autocomplete = false }: { autocomplete?: boolean }) {
  const [model, setModel] = useState<SdSelectValue>(1);
  const [address, setAddress] = useState<string | number | null>(1);
  const [changes, count] = useState(0);
  const common = {
    label: 'Nơi nhận',
    items: cities,
    valueField: 'id',
    displayField: 'name',
    viewed: 'inline',
    onSdChange: () => count((n) => n + 1),
  } as const;
  return (
    <section aria-label="Cập nhật nơi nhận">
      <h2>Chỉnh sửa tại chỗ</h2>
      <p>Chọn tên thành phố để sửa nơi nhận. Nhấn Escape để giữ giá trị hiện tại.</p>
      <div className="input-example">
        {autocomplete ? (
          <SdAutocomplete {...common} model={address} onModelChange={setAddress} />
        ) : (
          <SdSelect {...common} model={model} onModelChange={setModel} />
        )}
        <output>
          model = {JSON.stringify(autocomplete ? address : model)} · onSdChange × {changes}
        </output>
      </div>
    </section>
  );
}

async function validateRoute(value: SdSelectValue) {
  const keys = Array.isArray(value) ? value : [value];
  if (value === null || !keys.length) return 'Hãy chọn điểm giao hàng.';
  return keys.includes(2) ? 'Hôm nay chưa có chuyến đến Huế.' : '';
}

function DeliveryCheck({ autocomplete = false }: { autocomplete?: boolean }) {
  const form = useSdForm();
  const [route, setRoute] = useState<SdSelectValue>(0);
  const [city, setCity] = useState<number | string | null>(0);
  const [result, show] = useState('');
  const common = {
    form,
    name: 'destinations',
    label: 'Điểm giao hàng',
    items: cities,
    valueField: 'id',
    displayField: 'name',
    helperText: 'Chọn Huế để thử một tuyến tạm ngừng.',
    validator: validateRoute,
  } as const;
  return (
    <section aria-label="Kiểm tra tuyến giao hàng">
      <h2>Kiểm tra tuyến giao hàng</h2>
      <p>
        Đà Nẵng có mã 0.{' '}
        {autocomplete
          ? 'Biểu mẫu lưu một mã điểm đến.'
          : 'Biểu mẫu lưu danh sách mã, kể cả khi chỉ có một điểm đến.'}
      </p>
      <div className="input-example">
        {autocomplete ? (
          <SdAutocomplete
            {...common}
            model={city}
            onModelChange={(next) => {
              setCity(next);
              show('');
            }}
          />
        ) : (
          <SdSelect
            {...common}
            multiple
            model={route}
            onModelChange={(next) => {
              setRoute(next);
              show('');
            }}
          />
        )}
        <div>
          <SdButton
            type="outline"
            size="sm"
            title="Kiểm tra tuyến"
            onClick={() => {
              form.markAllAsTouched();
              show(
                form.valid ? 'Mã điểm đến trong biểu mẫu = ' + JSON.stringify(form.value.destinations) : '',
              );
            }}
          />
          <SdButton
            type="light"
            size="sm"
            title="Đặt lại tuyến"
            onClick={() => {
              form.reset();
              setRoute(0);
              setCity(0);
              show('');
            }}
          />
        </div>
        <output>{result}</output>
      </div>
    </section>
  );
}

const importedCodes: SdChipValue[] = [0, 0, 'A', 'A', 'B'];
function ImportedCodes() {
  const [codes, setCodes] = useState(importedCodes);
  const [changes, count] = useState(0);
  return (
    <section aria-label="Danh sách mã lớp">
      <h2>Giữ mã lặp khi chỉnh sửa</h2>
      <p>
        Dữ liệu ban đầu có năm dòng và ba mã khác nhau. Mỗi mã chỉ hiện một lần. Xóa A sẽ bỏ cả hai dòng mang
        mã A. Hai dòng có mã 0 được giữ lại.
      </p>
      <div className="input-example">
        <SdChip
          label="Mã lớp"
          autoId="class-codes"
          model={codes}
          maxVisible={1}
          clearable
          removable={(code) => code !== 0}
          onModelChange={setCodes}
          onSdChange={() => count((n) => n + 1)}
        />
        <output aria-label="Dữ liệu mã lớp">
          {JSON.stringify(codes)} · onSdChange × {changes}
        </output>
        <SdButton
          title="Khôi phục mã lớp"
          size="sm"
          type="outline"
          onClick={() => {
            setCodes(importedCodes);
            count(0);
          }}
        />
      </div>
    </section>
  );
}

const importedSessions = ['2026/03/11', '2026/03/07', '2026/03/11'];
function InlineAppointment() {
  const [when, book] = useState<SdDatetimeModelValue>('2026/08/15 09:30:00');
  return (
    <section aria-label="Lịch hẹn">
      <h2>Sửa giờ hẹn ngay trong dòng</h2>
      <p>
        Chọn ngày và điều chỉnh giờ bằng phím ↑ hoặc ↓. Nhấn “Xác nhận” để lưu, hoặc “Hủy” để giữ lịch hẹn cũ.
      </p>
      <div className="input-example">
        <SdDatetime
          label="Giờ hẹn"
          viewed="inline"
          autoId="appointment"
          clearable
          model={when}
          onModelChange={book}
          renderLabel={(label) => <span>{label}</span>}
          renderView={(_, text) => <strong>{text || 'Chưa hẹn'}</strong>}
        />
      </div>
    </section>
  );
}

function InlinePeriod() {
  const [period, change] = useState<SdDateRangeModelValue>({ from: '2026/03/07', to: '2026/03/09' });
  return (
    <section aria-label="Kỳ đối soát">
      <h2>Sửa kỳ đối soát ngay trong dòng</h2>
      <p>Chọn ngày đầu rồi nhấn Esc nếu chưa có ngày cuối. Mở lại lịch để chọn tiếp.</p>
      <div className="input-example">
        <SdDateRange
          label="Kỳ đối soát"
          viewed="inline"
          model={period}
          onModelChange={change}
          autoId="reconciliation"
          renderLabel={(label) => <span>{label}</span>}
          renderView={(_, text) => <strong>{text || 'Chưa đặt kỳ'}</strong>}
        />
      </div>
    </section>
  );
}

function InlineHandover() {
  const [day, setDay] = useState<SdDateModelValue>('2026/03/07');
  return (
    <section aria-label="Lịch bàn giao">
      <h2>Sửa ngày ngay trong dòng</h2>
      <p>Nhấn vào ngày bàn giao để mở lịch. Nhấn Esc để giữ ngày cũ hoặc chọn ngày khác để lưu.</p>
      <div className="input-example">
        <SdDate
          label="Ngày bàn giao"
          viewed="inline"
          model={day}
          onModelChange={setDay}
          autoId="handover"
          clearable
          renderLabel={(label) => <span>{label}</span>}
          renderView={(_, text) => <strong>{text || 'Chưa hẹn'}</strong>}
        />
      </div>
    </section>
  );
}

function ImportedSessions() {
  const form = useSdForm();
  const [sessions, setSessions] = useState<SdChipCalendarModel>(importedSessions);
  const [result, read] = useState('');
  return (
    <section aria-label="Lịch nhập từ tệp">
      <h2>Đọc dữ liệu trước và sau khi sửa</h2>
      <p>
        Ba dòng trong tệp có hai ngày khác nhau. Bấm Đọc dữ liệu để xem giá trị gốc. Sau khi thêm hoặc bỏ một
        ngày, biểu mẫu sẽ lưu giờ bắt đầu ngày tại Việt Nam dưới dạng ISO.
      </p>
      <div className="input-example">
        <SdCoreProvider configuration={{ timeZone: 'Asia/Ho_Chi_Minh' }}>
          <SdChipCalendar
            label="Ngày tập huấn"
            autoId="import"
            name="sessions"
            form={form}
            model={sessions}
            onModelChange={(next) => {
              setSessions(next);
              read('');
            }}
            transform="ISOString"
            displayFormat="EEE, d MMM yyyy"
            startAt="2026/03/08"
            renderPreview={(items) => <strong>Chỉnh sửa {items.length} ngày tập huấn</strong>}
          />
        </SdCoreProvider>
        <div className="actions">
          <SdButton
            title="Đọc dữ liệu"
            type="outline"
            size="sm"
            onClick={() => read(JSON.stringify(form.value.sessions))}
          />
          <SdButton
            title="Nhập lại"
            type="light"
            size="sm"
            onClick={() => {
              setSessions(importedSessions);
              read('');
            }}
          />
        </div>
        <output aria-label="Dữ liệu tập huấn">{result}</output>
      </div>
    </section>
  );
}
function TrainingDays() {
  const [days, setDays] = useState<SdChipCalendarModel>(['2026/03/11', '2026/03/07', '2026/03/08']);
  const [edits, count] = useState(0);
  return (
    <section aria-label="Lịch học theo nhóm">
      <h2>Chọn ngày từ danh sách thu gọn</h2>
      <p>
        Lớp học cần ít nhất hai buổi. Mở lịch bằng nút +2 hoặc phím mũi tên xuống. Ngày 7 được giữ cố định.
        Nhấn Xong để kiểm tra số buổi đã chọn.
      </p>
      <div className="input-example">
        <SdChipCalendar
          autoId="lessons"
          label="Ngày học"
          labelPlacement="top"
          startAt="2026/03/08"
          maxVisible={1}
          minCount={2}
          clearable
          hideInlineError
          model={days}
          removable={(key) => key !== '2026/03/07'}
          onModelChange={setDays}
          onSdChange={() => count((n) => n + 1)}
        />
        <output aria-label="Các buổi học">
          {JSON.stringify(days)} · onSdChange × {edits}
        </output>
        <SdButton
          type="outline"
          size="sm"
          title="Khôi phục buổi học"
          onClick={() => {
            setDays(['2026/03/11', '2026/03/07', '2026/03/08']);
            count(0);
          }}
        />
      </div>
    </section>
  );
}

function ChipSizes() {
  return (
    <section aria-label="Kích thước thẻ">
      <h2>Kích thước và giới hạn</h2>
      <p>Xóa từng thẻ để thấy bộ đếm thay đổi. Thẻ A được bảo vệ. Nút xóa hết sẽ ẩn khi chỉ còn thẻ này.</p>
      <div className="input-example">
        {(['sm', 'md', 'lg'] as const).map((size) => (
          <SizedChips key={size} size={size} />
        ))}
      </div>
    </section>
  );
}
function SizedChips({ size }: { size: 'sm' | 'md' | 'lg' }) {
  const [list, change] = useState<SdChipValue[]>(['A', 'B', 'C']);
  return (
    <SdChip
      size={size}
      label={'Thẻ ' + size}
      autoId={'size-' + size}
      model={list}
      onModelChange={change}
      clearable=""
      maxCount={3}
      maxVisible={2}
      removable={(v) => v !== 'A'}
    />
  );
}

function TopicPreview() {
  const [topics, setTopics] = useState<SdChipValue[]>([
    'Kỹ năng',
    'Phân tích dữ liệu và lập báo cáo tài chính cho doanh nghiệp',
  ]);
  return (
    <section aria-label="Biên tập chuyên đề">
      <h2>Chỉnh sửa từ dòng tóm tắt</h2>
      <p>
        Nhấn Enter hoặc phím cách để mở danh sách. Dùng phím mũi tên trái từ ô trống để xem tên đầy đủ của
        chuyên đề cuối. Nhấn Tab để lưu và trở lại dòng tóm tắt.
      </p>
      <div className="input-example">
        <SdChip
          label="Chuyên đề"
          renderPreview={(rows) => <strong>Chỉnh sửa {rows.length} chuyên đề</strong>}
          model={topics}
          onModelChange={setTopics}
        />
        <SdChip
          label="Chuyên đề"
          labelPlacement="top"
          renderLabel={(label) => <strong>{label} đã lưu</strong>}
          model={topics}
          viewed
        />
      </div>
    </section>
  );
}

function ProductLookup({ select = false }: { select?: boolean }) {
  const [items] = useState(() =>
    Array.from({ length: 10000 }, (_, id) => ({
      id,
      name: 'Sản phẩm ' + String(id).padStart(4, '0'),
      locked: id === 1,
    })),
  );
  const [model, setModel] = useState<string | number | null>(null);
  const [edits, record] = useState(0);
  const [product, setProduct] = useState<SdSelectValue>(null);
  const [basket, setBasket] = useState<SdSelectValue>([]);
  const [changes, count] = useState(0);
  const common = {
    items,
    valueField: 'id',
    displayField: 'name',
    disabledField: 'locked',
    itemSize: 40,
    virtualScroll: true,
  } as const;
  const single = { ...common, label: 'Mã sản phẩm', onSdChange: () => record((n) => n + 1) };
  return (
    <section aria-label="Tra cứu sản phẩm">
      <h2>Tìm trong 10.000 sản phẩm</h2>
      <p>Dùng phím mũi tên để di chuyển. Sản phẩm 0001 đã khóa. Nhấn Enter để chọn một dòng khác.</p>
      <div className="input-example">
        {select ? (
          <SdSelect {...single} model={product} onModelChange={setProduct} />
        ) : (
          <SdAutocomplete {...single} model={model} onModelChange={setModel} />
        )}
        <output aria-label="Lựa chọn sản phẩm">
          model = {JSON.stringify(select ? product : model)} · onSdChange × {edits}
        </output>
      </div>
      {select && (
        <>
          <h3>Chọn nhiều sản phẩm</h3>
          <p>
            Dùng Home và End để đến hai đầu danh sách. Ctrl+A chọn tất cả sản phẩm khả dụng. Đóng danh sách để
            ghi nhận thay đổi.
          </p>
          <div className="input-example">
            <SdSelect
              {...common}
              label="Sản phẩm trong đơn"
              model={basket}
              multiple
              showSelectAll
              onModelChange={setBasket}
              onSdChange={() => count((n) => n + 1)}
              renderSelected={(chosen, display) =>
                chosen.length > 3 ? chosen.length + ' sản phẩm' : display
              }
            />
            <output aria-label="Số sản phẩm">
              Đã chọn {Array.isArray(basket) ? basket.length : 0} · onSdChange × {changes}
            </output>
          </div>
        </>
      )}
    </section>
  );
}

function WarehouseLookup({ autocomplete = false }: { autocomplete?: boolean }) {
  const [zone, setZone] = useState<SdSelectValue>(0);
  const [warehouse, setWarehouse] = useState<string | number | null>(null);
  const [items, setItems] = useState<typeof loadWarehouse>(() => loadWarehouse);
  const [summary, summarize] = useState('');
  const [edits, record] = useState(0);
  const common = {
    label: 'Kho xuất hàng',
    valueField: 'id',
    displayField: 'name',
    items,
    onSdChange: () => record((n) => n + 1),
  } as const;
  return (
    <section aria-label="Tra cứu kho">
      <h2>Giữ tên kho sau khi tìm kiếm</h2>
      <p>
        {autocomplete
          ? 'Gõ “Nam” và chọn kho. Tên kho vẫn hiện sau khi đóng danh sách.'
          : 'Mở danh sách, đợi tên kho xuất hiện rồi nhấn Escape. Mã 0 giữ nguyên và tên vừa tìm được vẫn hiển thị.'}
      </p>
      <div className="input-example">
        {autocomplete ? (
          <SdAutocomplete {...common} model={warehouse} onModelChange={setWarehouse} />
        ) : (
          <SdSelect
            {...common}
            model={zone}
            onModelChange={setZone}
            renderFooter={(ctx) => (
              <SdSelectFooterAction context={ctx} when={canListWarehouses}>
                {({ filteredItems }) => (
                  <SdButton
                    title="Xem danh sách kho"
                    size="sm"
                    type="light"
                    color="primary"
                    onClick={() => summarize(filteredItems.map((item) => item.name).join(' · '))}
                  />
                )}
              </SdSelectFooterAction>
            )}
          />
        )}
        <output>
          model = {JSON.stringify(autocomplete ? warehouse : zone)} · onSdChange × {edits}
        </output>
      </div>
      {!autocomplete && (
        <p>Nhấn Tab trong danh sách để tới nút “Xem danh sách kho”. Nhấn Escape để trở về ô chọn.</p>
      )}
      {summary && <p aria-live="polite">{summary}</p>}
      <SdButton
        type="outline"
        size="sm"
        title="Giả lập lỗi tìm kho"
        onClick={() => setItems(failingWarehouseLookup)}
      />
      <p className="note">
        Sau khi bật giả lập, nhập “Nam” để gặp lỗi. Nhấn Tab tới “Thử lại” rồi nhấn Enter để giữ từ khóa và
        tìm lại.
      </p>
      <p className="note">
        Ví dụ dùng dữ liệu cục bộ để mô phỏng yêu cầu bất đồng bộ. Tra cứu theo mã trả về danh sách rỗng. Chỉ
        tìm kiếm theo tên mới trả về bản ghi.
      </p>
    </section>
  );
}
export const editors = [
  field<string>(
    'search-field',
    'SdSearchField',
    'Nhập từ khóa, nhấn Tab tới nút xóa hoặc nhấn Enter khi cần áp dụng bộ lọc trong ứng dụng của bạn. Ví dụ này ghi nhận từng thay đổi.',
    '',
    'ariaLabel="Tìm khách hàng" placeholder="Tìm khách hàng" clearable onCleared={()=>setModel("")}',
    (p) => (
      <SdSearchField
        {...p}
        ariaLabel="Tìm khách hàng"
        placeholder="Tìm khách hàng"
        clearable
        onCleared={() => p.onModelChange('')}
      />
    ),
    'string',
  ),
  field<string | null>(
    'scan-input',
    'SdScanInput',
    'Nhập mã kiện hàng rồi nhấn Enter. Quét lại cùng mã để thử cảnh báo trùng. Mã bắt đầu bằng X- sẽ bị từ chối. Ví dụ xử lý tại chỗ và không dùng camera.',
    null,
    'label="Mã kiện hàng" camera="off" autoId="parcel" historySize={5} undoable validate={async code=>code.startsWith("X-")?{status:"rejected",message:"Ngoài danh sách"}:{status:"accepted"}}',
    (p) => (
      <SdScanInput
        {...p}
        label="Mã kiện hàng"
        camera="off"
        autoId="parcel"
        historySize={5}
        undoable
        validate={async (code) =>
          code.startsWith('X-') ? { status: 'rejected', message: 'Ngoài danh sách' } : { status: 'accepted' }
        }
      />
    ),
    'string | null',
  ),
  field<SdChipCalendarModel>(
    'chip-calendar',
    'SdChipCalendar',
    'Bấm vào tiêu đề tháng để chọn năm và tháng. Chọn tối đa ba ngày trực. Ngày 8 tháng 3 năm 2026 được giữ cố định.',
    ['2026/03/08'],
    'label="Ngày trực" startAt="2026/03/08" maxCount={3} removable={day=>day!=="2026/03/08"} clearable',
    (p) => (
      <SdChipCalendar
        {...p}
        label="Ngày trực"
        startAt="2026/03/08"
        maxCount={3}
        removable={(day) => day !== '2026/03/08'}
        clearable
      />
    ),
    'SdChipCalendarModel',
    <>
      <TrainingDays />
      <ImportedSessions />
    </>,
  ),
  field<SdChipValue[]>(
    'chip',
    'SdChip',
    'Nhập từng chủ đề bằng Enter hoặc dán nhiều dòng. Mục Nội bộ luôn được giữ lại.',
    ['Nội bộ', 'Đào tạo', 'Hội thảo'],
    'label="Chủ đề" maxVisible={2} maxCount={5} removable={v=>v!=="Nội bộ"} clearable',
    (p) => (
      <SdChip {...p} label="Chủ đề" maxVisible={2} maxCount={5} removable={(v) => v !== 'Nội bộ'} clearable />
    ),
    'SdChipValue[]',
    <>
      <ImportedCodes />
      <TopicPreview />
      <ChipSizes />
    </>,
  ),
  field<SdDateModelValue>(
    'date',
    'SdDate',
    'Nhập ngày theo dạng dd/MM/yyyy hoặc nhấn Alt + ↓ để mở lịch. Chọn ngày để lưu ngay, nhấn Esc để quay lại. Chỉ đặt lịch trong năm 2026, trừ ngày 13 hằng tháng.',
    '2026/08/15',
    'label="Ngày hẹn" min="2026/01/01" max="2026/12/31" clearable dateFilter={day => day.getDate() !== 13}',
    (p) => (
      <SdDate
        {...p}
        label="Ngày hẹn"
        min="2026/01/01"
        max="2026/12/31"
        clearable
        dateFilter={(day) => day.getDate() !== 13}
      />
    ),
    'SdDateModelValue',
    <InlineHandover />,
  ),
  field<SdDateRangeModelValue>(
    'date-range',
    'SdDateRange',
    'Chọn ngày đầu rồi chọn ngày cuối để đóng lịch. Chọn một ngày sớm hơn để đổi ngày đầu. Mở lại lịch để xem tổng số ngày.',
    { from: '2026/03/07', to: '2026/03/09' },
    'label="Kỳ báo cáo" clearable',
    (p) => <SdDateRange {...p} label="Kỳ báo cáo" clearable />,
    'SdDateRangeModelValue',
    <InlinePeriod />,
  ),
  field<SdDatetimeModelValue>(
    'datetime',
    'SdDatetime',
    'Nhập đủ ngày giờ và giây hoặc nhấn Enter để xác nhận kiểu nhập tắt. Alt + ↓ mở lịch. Nhấn Esc để hủy.',
    '2026/08/15 09:30:45',
    'label="Ngày giờ" showSeconds clearable',
    (p) => <SdDatetime {...p} label="Ngày giờ" showSeconds clearable />,
    'SdDatetimeModelValue',
    <InlineAppointment />,
  ),
  field<SdTimeModelValue>(
    'time',
    'SdTime',
    'Nhập giờ theo định dạng HH:mm. Dùng phím ↑ hoặc ↓ để đổi 15 phút, Alt + ↓ để mở bộ chọn.',
    '08:00',
    'label="Giờ hẹn" step={15} clearable',
    (p) => <SdTime {...p} label="Giờ hẹn" step={15} clearable />,
    'SdTimeModelValue',
  ),
  field<SdTimeRangeModelValue>(
    'time-range',
    'SdTimeRange',
    'Thử nhập giờ bắt đầu muộn hơn giờ kết thúc để kiểm tra ca làm việc.',
    { from: '08:00', to: '17:00' },
    'label="Ca làm việc" step={15}',
    (p) => <SdTimeRange {...p} label="Ca làm việc" step={15} />,
    'SdTimeRangeModelValue',
  ),
  field<SdTreeSelectModel<number>>(
    'tree-select',
    'SdTreeSelect',
    'Chọn nhóm và các đơn vị con. Thử tìm kiếm, hủy thay đổi rồi mở lại để kiểm tra kết quả.',
    [3],
    `label="Đơn vị" modalTitle="Chọn đơn vị" multiple cascade="descendants"
    valueField="code" displayField="name" items={${JSON.stringify(departments)}}`,
    (p) => (
      <SdTreeSelect
        {...p}
        label="Đơn vị"
        modalTitle="Chọn đơn vị"
        multiple
        cascade="descendants"
        valueField="code"
        displayField="name"
        items={departments}
      />
    ),
    'SdTreeSelectModel<number>',
  ),
  field<SdSelectValue>(
    'select',
    'SdSelect',
    'Tìm và chọn một bản ghi bằng khóa số.',
    null,
    cityProps,
    (p) => <SdSelect {...p} label="Thành phố" items={cities} valueField="id" displayField="name" />,
    'SdSelectValue',
    <>
      <WarehouseLookup />
      <InlineDelivery />
      <ProductLookup select />
      <DeliveryCheck />
    </>,
  ),
  field<string | number | null>(
    'autocomplete',
    'SdAutocomplete',
    'Gõ “Đà” để tìm Đà Nẵng. Nếu dùng bộ gõ, hãy xác nhận chữ trước rồi nhấn Enter để chọn thành phố.',
    null,
    cityProps,
    (p) => <SdAutocomplete {...p} label="Thành phố" items={cities} valueField="id" displayField="name" />,
    'string | number | null',
    <>
      <WarehouseLookup autocomplete />
      <InlineDelivery autocomplete />
      <ProductLookup />
      <DeliveryCheck autocomplete />
    </>,
  ),
  field<number | null>(
    'input-number',
    'SdInputNumber',
    'Nhập đơn giá với hai chữ số thập phân và giá trị tối thiểu bằng 0.',
    null,
    'label="Đơn giá" precision={2} min={0}',
    (p) => <SdInputNumber {...p} label="Đơn giá" precision={2} min={0} />,
    'number | null',
    <InlineBudget />,
  ),
  field<string | null>(
    'input-color',
    'SdInputColor',
    'Nhập mã HEX hoặc dùng bảng màu của trình duyệt.',
    '#1677ff',
    'label="Màu chủ đạo" clearable',
    (p) => <SdInputColor {...p} label="Màu chủ đạo" clearable />,
    'string | null',
    <InlineAccent />,
  ),
  field<string>(
    'textarea',
    'SdTextarea',
    'Nhập ghi chú nhiều dòng, tối đa 120 ký tự.',
    '',
    'label="Ghi chú" rows={3} maxlength={120}',
    (p) => <SdTextarea {...p} label="Ghi chú" rows={3} maxlength={120} />,
    'string',
  ),
];
