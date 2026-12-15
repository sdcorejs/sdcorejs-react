import { useState } from 'react';
import {
  SdCoreProvider,
  SdInput,
  SdSegmented,
  SdButton,
  SdSelect,
  SdTreeSelect,
  type SdTreeSelectModel,
  SdChipCalendar,
  type SdChipCalendarModel,
  SdChip,
  type SdChipValue,
  SdAutocomplete,
  SdRadio,
  SdSwitch,
  SdCheckbox,
  SdDate,
  SdDateRange,
  SdTime,
  SdTimeRange,
  SdDatetime,
  useSdForm,
  type SdSelectValue,
  type SdDateModelValue,
  type SdDateRangeModelValue,
  type SdTimeModelValue,
  type SdTimeRangeModelValue,
  type SdRadioValue,
  type SdDatetimeModelValue,
} from '@sdcorejs/react';
import { departments } from './departments';
import './booking.scss';

const sites = [
  { id: 0, name: 'Đà Nẵng' },
  { id: 1, name: 'Hà Nội' },
  { id: 2, name: 'Huế' },
];
const instructors = [
  { id: 0, name: 'Lê Mai' },
  { id: 1, name: 'Trần An' },
  { id: 2, name: 'Đỗ Hà' },
];
const modes = [
  { value: 'once', label: 'Một buổi' },
  { value: 'series', label: 'Nhiều buổi' },
];
const venues = [
  { id: 0, name: 'Tại lớp' },
  { id: 1, name: 'Trực tuyến' },
];

function Schedule() {
  const form = useSdForm();
  const [title, rename] = useState<string | null>(null);
  const [breaks, pickBreaks] = useState<SdChipCalendarModel>([]);
  const [topics, setTopics] = useState<SdChipValue[]>([]);
  const [teams, pickTeams] = useState<SdTreeSelectModel<number>>([3]);
  const [site, locate] = useState<SdSelectValue>(null);
  const [instructor, assign] = useState<string | number | null>(null);
  const [mode, choose] = useState('once');
  const [venue, changeVenue] = useState<SdRadioValue>(0);
  const [day, pickDay] = useState<SdDateModelValue>('2027/08/18');
  const [start, pickStart] = useState<SdTimeModelValue>('09:00');
  const [days, pickDays] = useState<SdDateRangeModelValue>({ from: '2027/08/18', to: '2027/08/20' });
  const [hours, pickHours] = useState<SdTimeRangeModelValue>({ from: '09:00', to: '11:30' });
  const [reminder, enable] = useState(false);
  const [notify, plan] = useState<SdDatetimeModelValue>('2027-08-18T01:00:00.000Z');
  const [materials, attach] = useState(false);
  const [result, report] = useState<{ payload?: Readonly<Record<string, unknown>>; message: string }>();
  const series = mode === 'series';
  const online = venue === 1;
  const updated = () => report(undefined);
  return (
    <form
      className="booking"
      aria-label="Lịch đào tạo"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        form.markAllAsTouched();
        if (!form.valid)
          return report({ message: form.pending ? 'Đang kiểm tra dữ liệu.' : 'Kiểm tra các trường có lỗi.' });
        report({ payload: form.value, message: 'Lịch hợp lệ. Dữ liệu chỉ hiển thị trong ví dụ này.' });
      }}
    >
      <fieldset>
        <legend>Thông tin lớp</legend>
        <div className="booking__grid">
          <SdInput
            form={form}
            labelPlacement="top"
            label="Tên lớp"
            name="title"
            required
            model={title}
            onModelChange={rename}
            onSdChange={updated}
          />
          <SdAutocomplete
            form={form}
            labelPlacement="top"
            label="Giảng viên"
            name="instructor"
            required
            items={instructors}
            valueField="id"
            displayField="name"
            model={instructor}
            onModelChange={assign}
            onSdChange={updated}
          />
          <SdRadio
            form={form}
            label="Hình thức"
            name="venue"
            items={venues}
            valueField="id"
            displayField="name"
            model={venue}
            onModelChange={changeVenue}
            onSdChange={updated}
          />
          <SdSelect
            form={form}
            label="Cơ sở"
            labelPlacement="top"
            name="site"
            required
            disabled={online}
            items={sites}
            valueField="id"
            displayField="name"
            model={site}
            onModelChange={locate}
            onSdChange={updated}
          />
        </div>
        <SdChip
          form={form}
          name="topics"
          label="Chủ đề"
          model={topics}
          onModelChange={setTopics}
          onSdChange={updated}
          clearable
          maxCount={4}
        />
        <SdTreeSelect
          name="teams"
          label="Nhóm tham dự"
          form={form}
          items={departments}
          multiple
          cascade="descendants"
          valueField="code"
          displayField="name"
          model={teams}
          onModelChange={pickTeams}
          onSdChange={updated}
        />
      </fieldset>
      <fieldset>
        <legend>Thời gian học</legend>
        <SdSegmented
          name="mode"
          form={form}
          ariaLabel="Lịch học"
          items={modes}
          model={mode}
          onModelChange={(v) => {
            if (typeof v === 'string') choose(v);
          }}
          onSdChange={updated}
        />
        <div className="booking__grid" onChangeCapture={updated}>
          {series ? (
            <>
              <SdDateRange
                form={form}
                label="Ngày học"
                name="days"
                model={days}
                required
                onModelChange={(range) => {
                  pickDays(range);
                  pickBreaks([]);
                }}
                onSdChange={updated}
              />
              <SdChipCalendar
                form={form}
                label="Ngày nghỉ"
                name="breaks"
                model={breaks}
                startAt={days?.from}
                minDate={days?.from}
                maxDate={days?.to}
                disabled={!days?.from || !days?.to}
                clearable
                onModelChange={pickBreaks}
                onSdChange={updated}
              />
              <SdTimeRange
                form={form}
                label="Khung giờ"
                name="hours"
                step={15}
                model={hours}
                required
                onModelChange={pickHours}
                onSdChange={updated}
              />
            </>
          ) : (
            <>
              <SdDate
                form={form}
                label="Ngày học"
                name="day"
                model={day}
                required
                onModelChange={pickDay}
                onSdChange={updated}
              />
              <SdTime
                form={form}
                label="Giờ bắt đầu"
                name="start"
                step={15}
                model={start}
                required
                onModelChange={pickStart}
                onSdChange={updated}
              />
            </>
          )}
        </div>
        <p>Giờ Việt Nam · Bước 15 phút</p>
      </fieldset>
      <fieldset>
        <legend>Thông báo</legend>
        <div className="booking__grid">
          <SdSwitch
            form={form}
            name="reminder"
            label="Nhắc lịch"
            model={reminder}
            onModelChange={(v) => enable(!!v)}
            onSdChange={updated}
          />
          <SdCheckbox
            form={form}
            name="materials"
            label="Đính kèm tài liệu"
            model={materials}
            onModelChange={(v) => attach(!!v)}
            onSdChange={updated}
          />
        </div>
        {reminder && (
          <div onChangeCapture={updated}>
            <SdDatetime
              form={form}
              name="notify"
              required
              label="Thời điểm nhắc"
              model={notify}
              transform="ISOString"
              onModelChange={plan}
              onSdChange={updated}
            />
          </div>
        )}
      </fieldset>
      <div className="booking__actions">
        <SdButton title="Kiểm tra lịch" htmlType="submit" color="primary" type="fill" />
        <SdButton title="Đặt lại" htmlType="reset" />
      </div>
      <div role="status" className="booking__status">
        {result?.message}
      </div>
      {result?.payload && (
        <section>
          <h2>Dữ liệu biểu mẫu</h2>
          <pre data-testid="schedule-value">{JSON.stringify(result.payload, null, 2)}</pre>
        </section>
      )}
    </form>
  );
}
export default function Booking() {
  const [revision, reset] = useState(0);
  return (
    <SdCoreProvider configuration={{ timeZone: 'Asia/Ho_Chi_Minh' }}>
      <div
        onReset={(event) => {
          event.preventDefault();
          reset((prev) => prev + 1);
        }}
      >
        <Schedule key={revision} />
      </div>
    </SdCoreProvider>
  );
}
