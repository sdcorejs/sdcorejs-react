import { useState } from 'react';
import { AppstoreOutlined } from '@ant-design/icons';
import {
  SdAvatar,
  SdAvatarGroup,
  SdBadge,
  SdBadgePicker,
  SdCard,
  SdCardGroup,
  SdDataState,
  SdHighlight,
  SdInform,
  type SdBadgePickerValue,
} from '@sdcorejs/react';
import { Playground, Reference, Toggle } from './ui';

const people = [{ src: 'Nguyễn Hà' }, { src: 'An Bình' }, { src: 'Mai Chi' }, { src: 'Trần Sơn' }];
const sections = [
  ['avatar', 'SdAvatar', 'Hiển thị tên viết tắt hoặc ảnh đại diện cùng trạng thái liên lạc.', 'Trực tuyến'],
  [
    'avatar-group',
    'SdAvatarGroup',
    'Giới hạn số ảnh đại diện hiển thị và xem các thành viên còn lại.',
    'Hiện tất cả',
  ],
  ['badge', 'SdBadge', 'Ghép nhãn trạng thái với nội dung và màu có ý nghĩa.', 'Đã xử lý'],
  ['badge-picker', 'SdBadgePicker', 'Chọn màu, biểu tượng và kiểu nhãn rồi xác nhận thay đổi.', 'disabled'],
  ['card', 'SdCard', 'Trình bày một số liệu có tiêu đề và trạng thái tải.', 'loading'],
  ['card-group', 'SdCardGroup', 'Chọn một hoặc nhiều phương thức nhận hàng.', 'Chọn nhiều'],
  ['data-state', 'SdDataState', 'Mô tả trạng thái dữ liệu và thử lại sau lỗi kết nối.', 'Ngoại tuyến'],
  ['highlight', 'SdHighlight', 'Tìm cụm từ tiếng Việt không cần gõ dấu và tô sáng phần khớp.', 'Tìm “nang”'],
  ['inform', 'SdInform', 'Thông báo kết quả thao tác và cung cấp hành động tiếp theo.', 'Cho phép đóng'],
] as const;
type Path = (typeof sections)[number][0];
function Display({ path, name, control }: { path: Path; name: string; control: string }) {
  const initial = !['card', 'card-group', 'avatar-group', 'badge-picker'].includes(path);
  const [flag, update] = useState(initial),
    [feedback, log] = useState(''),
    [version, refresh] = useState(0);
  const [badge, change] = useState<SdBadgePickerValue>({ type: 'tag', color: 'success', icon: null });
  const [choice, choose] = useState<string | string[] | null>(null);
  const status = flag ? 'success' : 'warning';
  const title = flag ? 'Đã xử lý' : 'Chờ xử lý';
  const sources = {
    avatar: `<SdAvatar src="Nguyễn Hà" status="${status}" statusLabel="${flag ? 'Trực tuyến' : 'Vắng mặt'}" />`,
    'avatar-group': `<SdAvatarGroup items={${JSON.stringify(people)}} max={${flag ? 4 : 2}} />`,
    badge: `<SdBadge type="pair" label="Hồ sơ" title="${title}" color="${status}" />`,
    'badge-picker': `<SdBadgePicker label="Kiểu nhãn" previewTitle="Ưu tiên" disabled={${flag}}
  onSdChange={value => console.log(value)} />`,
    card: `<SdCard loading={${flag}} content={{layout:'stat',data:{label:'Đơn hàng',value:128}}} />`,
    'card-group': `<SdCardGroup<string> multiple={${flag}} model={choice} onModelChange={setChoice}>
  <SdCard value="pickup">Tại cửa hàng</SdCard>
  <SdCard value="home">Tận nhà</SdCard>
</SdCardGroup>`,
    'data-state': `<SdDataState state="${flag ? 'offline' : 'success'}" retryable={${flag}} onSdRetry={reload} />`,
    highlight: `<SdHighlight text="Đà Nẵng • Quảng Nam" term="${flag ? 'nang' : 'nam'}" />`,
    inform: `<SdInform type="tip" title="Đã lưu bản nháp" closable={${flag}}
  actionLabel="Hoàn tác" onSdAction={undo} />`,
  };
  const previews = {
    avatar: (
      <SdAvatar src="Nguyễn Hà" status={status} statusLabel={flag ? 'Trực tuyến' : 'Vắng mặt'} size={56} />
    ),
    'avatar-group': <SdAvatarGroup items={people} max={flag ? 4 : 2} />,
    badge: <SdBadge type="pair" label="Hồ sơ" title={title} color={status} />,
    'badge-picker': (
      <SdBadgePicker
        {...badge}
        label="Kiểu nhãn"
        previewTitle="Ưu tiên"
        disabled={flag}
        onSdChange={(v) => {
          change(v);
          log(v.type + ' · ' + v.color);
        }}
      />
    ),
    card: <SdCard loading={flag} content={{ layout: 'stat', data: { label: 'Đơn hàng', value: 128 } }} />,
    'card-group': (
      <SdCardGroup<string>
        multiple={flag}
        model={choice}
        onModelChange={(v) => {
          choose(v);
          log(JSON.stringify(v));
        }}
      >
        <SdCard value="pickup" content={{ layout: 'option', data: { title: 'Tại cửa hàng' } }} />
        <SdCard value="home" content={{ layout: 'option', data: { title: 'Tận nhà' } }} />
      </SdCardGroup>
    ),
    'data-state': (
      <SdDataState
        state={flag ? 'offline' : 'success'}
        retryable={flag}
        onSdRetry={() => {
          update(false);
          log('onSdRetry');
        }}
      />
    ),
    highlight: <SdHighlight text="Đà Nẵng • Quảng Nam" term={flag ? 'nang' : 'nam'} />,
    inform: (
      <SdInform
        type="tip"
        title="Đã lưu bản nháp"
        closable={flag}
        actionLabel="Hoàn tác"
        onSdAction={() => log('Đã hoàn tác')}
        onSdClosed={() => log('Đã đóng')}
      />
    ),
  };
  function reset(value: boolean) {
    refresh((n) => n + 1);
    update(value);
    choose(null);
    log('');
  }
  return (
    <>
      <Playground
        feedback={feedback}
        controls={<Toggle label={control} value={flag} set={reset} />}
        onReset={() => {
          reset(initial);
          change({ type: 'tag', color: 'success', icon: null });
        }}
        code={sources[path]}
      >
        <div key={version} className="display-demo">
          {previews[path]}
        </div>
      </Playground>
      <Reference name={name} path={'components/' + path.replace(/-(group|picker)$/, '')} />
    </>
  );
}
export const displayPages = sections.map(([path, name, description, control]) => ({
  path,
  name,
  description,
  group: 'Thành phần',
  icon: AppstoreOutlined,
  example: function DisplayPage() {
    return <Display path={path} name={name} control={control} />;
  },
}));
