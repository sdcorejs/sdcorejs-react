// What an application gives to both forms. A scenario can send data only, so everything with a function lives here.

const cities = [
  { value: 'hn', label: 'Hà Nội', data: { zip: '100000', region: { name: 'Bắc' }, size: 8 } },
  { value: 'dn', label: 'Đà Nẵng', data: { zip: '550000', region: { name: 'Trung' } } },
  { value: 'hcm', label: 'TP HCM', data: { zip: '700000', region: { name: 'Nam' }, size: 9 } },
];

export const formOption = (on: (name: string, value: unknown) => void) => ({
  catalogs: [
    {
      id: 'cities',
      label: 'Thành phố',
      params: [{ name: 'region', label: 'Vùng' }],
      fields: [
        { name: 'zip', label: 'Mã bưu chính' },
        { name: 'region.name', label: 'Tên vùng' },
        { name: 'size', label: 'Dân số' },
      ],
      load: async (params: Record<string, unknown>) => {
        on('load', { ...params });
        return cities.filter(({ data }) => !params['region'] || data.region.name === params['region']);
      },
    },
    {
      id: 'streets',
      label: 'Đường',
      params: [{ name: 'city', label: 'Thành phố', required: true }],
      load: async (params: Record<string, unknown>) => {
        on('streets', { ...params });
        return [1, 2, 3].map((n) => ({
          value: `${String(params['city'])}-${n}`,
          label: `Đường ${n} ${String(params['city'])}`,
        }));
      },
    },
    { id: 'broken', label: 'Hỏng', load: async () => Promise.reject(new Error('Không tải được')) },
  ],
  templates: [
    {
      id: 'tax',
      label: 'Mã số thuế',
      field: {
        id: 'template',
        type: 'textfield',
        key: 'taxCode',
        label: 'Mã số thuế',
        validation: { required: true, pattern: { value: '^\\d{10}$', message: 'Gồm 10 chữ số' } },
      },
    },
  ],
  validators: [
    {
      id: 'total',
      label: 'Tổng tiền',
      validate: (value: Record<string, unknown>) => (Number(value['amount']) > 100 ? 'Quá 100' : null),
    },
    {
      id: 'later',
      label: 'Kiểm tra chậm',
      validate: async (value: Record<string, unknown>) => (value['name'] === 'cũ' ? 'Tên đã có' : null),
    },
  ],
  htmlDefinitions: [
    {
      id: 'terms',
      label: 'Điều khoản',
      type: 'static',
      content: '<p>Kính gửi <b>${name}</b>, <script>alert(1)</script>hạn ${day}</p>',
      variables: [
        { key: 'name', label: 'Tên', value: 'quý khách' },
        { key: 'day', label: 'Ngày', value: '30' },
      ],
    },
    {
      id: 'summary',
      label: 'Tóm tắt',
      type: 'query',
      params: [{ name: 'code', label: 'Mã' }],
      content: async (params: Record<string, unknown>) => {
        on('html', { ...params });
        return `<p>Mã ${String(params['code'] ?? 'chưa có')}</p>`;
      },
    },
  ],
});
