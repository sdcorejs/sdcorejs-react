// The table of both pages. The React page imports this file too, so both get the same option.

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a scenario sends plain data, and the two option types differ
type Plain = Record<string, any>;
type Tell = (name: string, value?: unknown) => void;

const states = [
  { id: 'new', name: 'Mới' },
  { id: 'sent', name: 'Đã gửi' },
];
const rows = Array.from({ length: 25 }, (_, index) => ({
  id: index + 1,
  code: 'DH-' + (index + 1),
  customer: ['An', 'Bình', 'Chi'][index % 3],
  price: (index + 1) * 10,
  quantity: index % 4,
  state: states[index % 2]!.id,
  note: 'Ghi chú ' + (index + 1),
}));

/** What the loader is asked for, without what the two sides write in another way. */
function asked(request: Plain, paging: Plain) {
  const { rawColumnFilter, columnOperator, search, orderBy, orderDirection, pageNumber, pageSize } = request;
  return {
    rawColumnFilter,
    columnOperator,
    search: search && {
      term: search.term,
      filters: Object.fromEntries(Object.entries(search.filters).sort()),
    },
    order: orderBy ? [orderBy, orderDirection] : null,
    page: [pageNumber, pageSize],
    // Angular lists the group too, and the columns of a group last.
    columns: request['visibledColumns']
      ?.filter((column: Plain) => column['type'] !== 'children')
      .map((column: Plain) => column['field'])
      .sort(),
    filters: paging['filters'],
    orders: paging['orders'],
  };
}

/** `more` holds what a scenario sets on top. */
export function tableOption({ kind = 'server', columns = {}, ...more }: Plain, on: Tell): Plain {
  const own = (field: string, column: Plain) => ({ field, ...column, ...columns[field] });
  const option: Plain = {
    type: kind,
    sort: { enable: true },
    paginate: { pageSize: 5, pages: [5, 10] },
    columns: [
      own('code', { type: 'string', title: 'Mã đơn', width: '120px', sortable: true }),
      own('customer', { type: 'string', title: 'Khách hàng', width: '160px', sortable: true }),
      own('money', {
        type: 'children',
        title: 'Nhóm tiền',
        children: [
          own('price', { type: 'number', title: 'Đơn giá', width: '110px', sortable: true }),
          own('quantity', { type: 'number', title: 'Số lượng', width: '110px' }),
        ],
      }),
      own('state', {
        type: 'values',
        title: 'Trạng thái',
        width: '140px',
        option: { items: states, valueField: 'id', displayField: 'name' },
      }),
      own('note', { type: 'string', title: 'Ghi chú', width: '160px', invisible: true }),
    ],
    ...more,
    items:
      kind === 'local'
        ? () => rows
        : async (request: Plain, paging: Plain) => {
            on('items', asked(request, paging));
            const start = request['pageNumber'] * request['pageSize'];
            return { items: rows.slice(start, start + request['pageSize']), total: rows.length };
          },
  };
  if (more['expand'])
    option['expand'] = {
      ...more['expand'],
      disabled: (row: Plain) => row['id'] === 3,
      onExpand: async (row: Plain) => {
        on('expand', row['id']);
        await new Promise((done) => setTimeout(done, 20));
        return 'chi tiết ' + row['id'];
      },
    };
  if (more['config'])
    option['config'] = {
      ...more['config'],
      onResize: (field: string, width: string, widths: Plain) =>
        on('resize', [field, width, Object.keys(widths).sort()]),
    };
  if (more['commands']) {
    const click = (name: string) => (row: Plain) => on(name, row['id']);
    const commands = [
      { title: 'Sửa', icon: 'edit', click: click('edit') },
      {
        title: 'Khác',
        icon: 'more_vert',
        children: [
          {
            title: 'In phiếu',
            icon: 'print',
            hidden: async (row: Plain) => row['id'] === 2,
            click: click('print'),
          },
          { title: 'Xoá', icon: 'delete', disabled: (row: Plain) => row['id'] === 1, click: click('remove') },
        ],
      },
      { title: 'Ẩn', icon: 'block', hidden: true, click: click('never') },
    ];
    delete option['commands'];
    option['command'] = { ...more['commands'], commands };
  }
  return option;
}
