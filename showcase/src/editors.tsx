import {
  SdSearchField,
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
    'Chọn tối đa ba ngày. Mỗi lần bấm sẽ cập nhật dữ liệu ngay. Ngày 8 tháng 3 được giữ cố định.',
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
  ),
  field<SdDateModelValue>(
    'date',
    'SdDate',
    'Nhập ngày theo dạng dd/MM/yyyy hoặc mở lịch. Ví dụ này chỉ cho đặt lịch trong năm 2026 và loại trừ ngày 13 hằng tháng.',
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
  ),
  field<SdDateRangeModelValue>(
    'date-range',
    'SdDateRange',
    'Chọn khoảng ngày cho báo cáo. Tổng số ngày bao gồm ngày bắt đầu và ngày kết thúc.',
    { from: '2026/03/07', to: '2026/03/09' },
    'label="Kỳ báo cáo" clearable',
    (p) => <SdDateRange {...p} label="Kỳ báo cáo" clearable />,
    'SdDateRangeModelValue',
  ),
  field<SdDatetimeModelValue>(
    'datetime',
    'SdDatetime',
    'Nhập đủ ngày giờ và giây hoặc nhấn Enter để xác nhận kiểu nhập tắt. Alt + ↓ mở lịch. Nhấn Esc để hủy.',
    '2026/08/15 09:30:45',
    'label="Ngày giờ" showSeconds clearable',
    (p) => <SdDatetime {...p} label="Ngày giờ" showSeconds clearable />,
    'SdDatetimeModelValue',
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
  ),
  field<string | number | null>(
    'autocomplete',
    'SdAutocomplete',
    'Gõ vài ký tự để lọc danh sách rồi chọn một thành phố.',
    null,
    cityProps,
    (p) => <SdAutocomplete {...p} label="Thành phố" items={cities} valueField="id" displayField="name" />,
    'string | number | null',
  ),
  field<number | null>(
    'input-number',
    'SdInputNumber',
    'Nhập đơn giá với hai chữ số thập phân và giá trị tối thiểu bằng 0.',
    null,
    'label="Đơn giá" precision={2} min={0}',
    (p) => <SdInputNumber {...p} label="Đơn giá" precision={2} min={0} />,
    'number | null',
  ),
  field<string | null>(
    'input-color',
    'SdInputColor',
    'Nhập mã HEX hoặc dùng bảng màu của trình duyệt.',
    '#1677ff',
    'label="Màu chủ đạo"',
    (p) => <SdInputColor {...p} label="Màu chủ đạo" />,
    'string | null',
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
