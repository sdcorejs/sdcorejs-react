import {
  SdEntityPicker,
  type SdEntityPickerDataProvider,
  type SdEntityPickerProps,
} from '@sdcorejs/react/forms/entity-picker';

interface Employee {
  id: number;
  name: string;
  email: string;
  team: string;
  active: boolean;
}
const teams = ['Kho vận', 'Bán hàng', 'Chăm sóc khách hàng', 'Kế toán'];
const names = [
  'Nguyễn Minh Anh',
  'Trần Quốc Bảo',
  'Lê Thu Cúc',
  'Phạm Tiến Dũng',
  'Hoàng Hải Đăng',
  'Võ Ngọc Hân',
  'Đặng Gia Huy',
  'Bùi Khánh Linh',
  'Đỗ Hoài Nam',
  'Ngô Bích Ngọc',
  'Dương Thanh Phong',
  'Lý Mỹ Quyên',
  'Phan Trọng Sơn',
  'Vũ Hồng Thảo',
  'Trịnh Anh Tuấn',
  'Mai Phương Uyên',
  'Hồ Quang Vinh',
  'Tô Hải Yến',
];
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
const staff: Employee[] = names.map((name, index) => ({
  id: 101 + index,
  name,
  email: fold(name).split(' ').reverse().join('.') + '@kho.example',
  team: teams[index % teams.length]!,
  active: index !== 3 && index !== 10,
}));
const later = (signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, 350);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

/** Answers like a server: late, one page at a time. */
const provider: SdEntityPickerDataProvider<Employee, number> = {
  async load({ query, pageIndex, pageSize, orderBy, orderDirection, signal }) {
    await later(signal);
    const chosen = query.filters.flatMap((filter) =>
      'field' in filter && 'data' in filter && filter.field === 'team' && Array.isArray(filter.data)
        ? (filter.data as string[])
        : [],
    );
    const found = staff.filter(
      ({ name, email, team }) =>
        fold(name + ' ' + email).includes(fold(query.search ?? '')) &&
        (!chosen.length || chosen.includes(team)),
    );
    if (orderBy === 'name' || orderBy === 'team')
      found.sort((a, b) => a[orderBy].localeCompare(b[orderBy], 'vi') * (orderDirection === 'DESC' ? -1 : 1));
    const start = pageIndex * pageSize;
    return { items: found.slice(start, start + pageSize), total: found.length };
  },
  async hydrate(ids, signal) {
    await later(signal);
    return staff.filter(({ id }) => ids.includes(id));
  },
};
const columns: SdEntityPickerProps<Employee, number>['columns'] = [
  { type: 'string', field: 'name', title: 'Họ tên', sortable: true },
  { type: 'string', field: 'team', title: 'Bộ phận', sortable: true },
  { type: 'string', field: 'email', title: 'Email' },
];
const queryFields: SdEntityPickerProps<Employee, number>['queryFields'] = [
  {
    key: 'team',
    label: 'Bộ phận',
    type: 'values',
    option: { items: teams.map((team) => ({ team })), valueField: 'team', displayField: 'team' },
  },
];

export const staffCode = `label="Người nhận bàn giao" modalTitle="Chọn nhân viên" multiple pageSize={6}
    provider={provider} columns={columns} queryFields={queryFields}
    valueField="id" displayField="name" disabledEntity={(person) => !person.active}`;

export function StaffPicker(props: SdEntityPickerProps<Employee, number>) {
  return (
    <SdEntityPicker<Employee, number>
      {...props}
      label="Người nhận bàn giao"
      modalTitle="Chọn nhân viên"
      multiple
      pageSize={6}
      provider={provider}
      columns={columns}
      queryFields={queryFields}
      valueField="id"
      displayField="name"
      disabledEntity={({ active }) => !active}
    />
  );
}
