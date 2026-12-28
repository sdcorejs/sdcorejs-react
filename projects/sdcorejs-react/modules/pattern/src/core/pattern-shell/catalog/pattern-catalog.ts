// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/core/pattern-shell/catalog), MIT.
/** One sample route of the catalog page. */
export interface PatternCatalogRoute {
  /** Parts of the address below the patterns, e.g. `['product', '1', 'detail']`. */
  readonly segments: readonly string[];
  /** Query of the link, e.g. `{ lines: 'table' }`; `path` then shows them too, so it stays unique. */
  readonly query?: Readonly<Record<string, string>>;
  /** URL pattern as written in the docs, e.g. `product/:id/detail`. */
  readonly path: string;
  /** Selector or pattern the screen uses. */
  readonly layout: string;
  /** What the screen shows. */
  readonly shows: string;
}

/** One entity group of the catalog page. */
export interface PatternCatalogGroup {
  readonly key: string;
  readonly title: string;
  readonly summary: string;
  /** Pattern docs under `modules/pattern/docs/`. */
  readonly docs: readonly string[];
  readonly routes: readonly PatternCatalogRoute[];
}

/** The pattern screens by entity. Each group shows different situations, so none repeats another. */
export const PATTERN_CATALOG: readonly PatternCatalogGroup[] = [
  {
    key: 'product',
    title: 'Sản phẩm',
    summary: 'CRUD trên page: danh sách, tạo, chi tiết, cập nhật.',
    docs: ['list', 'detail', 'form', 'select', 'header-actions'],
    routes: [
      {
        segments: ['product'],
        path: 'product',
        layout: 'SdPageList',
        shows: 'Search bar và filter dưới cột. Mã có link theo quyền. Header có Tạo mới, menu Nhập/Xuất.',
      },
      {
        segments: ['product', 'create'],
        path: 'product/create',
        layout: 'SdPageForm',
        shows: 'Form một section, ProductStatusSelect cho trạng thái, lưu xong sang chi tiết.',
      },
      {
        segments: ['product', '1', 'detail'],
        path: 'product/:id/detail',
        layout: 'SdPageDetail',
        shows: 'Title "Chi tiết sản phẩm #mã", badge cạnh title, SdView theo section.',
      },
      {
        segments: ['product', '1', 'update'],
        path: 'product/:id/update',
        layout: 'SdPageForm',
        shows: 'Mã bị khóa. Dirty tính theo giá trị. Lưu lỗi vẫn giữ dữ liệu để thử lại.',
      },
      {
        segments: ['product', '999', 'detail'],
        path: 'product/999/detail',
        layout: 'Lỗi trước khi mở màn',
        shows:
          'API trả 404: trang báo không tìm thấy thay chỗ màn. Đổi vai trò để thấy 403, bật timeout để thấy lỗi mạng.',
      },
    ],
  },
  {
    key: 'customer',
    title: 'Khách hàng',
    summary: 'Thao tác trong drawer và hồ sơ 360°.',
    docs: ['record-360', 'drawer', 'relation', 'detail', 'states'],
    routes: [
      {
        segments: ['customer'],
        path: 'customer',
        layout: 'SdPageList + SdSideDrawer',
        shows:
          'Score card lọc theo loại khách. Mã mở drawer chi tiết, Tạo khách hàng mở drawer tạo; drawer không đổi URL, tải bản ghi bằng detail(id). beforeClose chặn X, Esc, backdrop khi còn thay đổi.',
      },
      {
        segments: ['customer', '12', '360'],
        path: 'customer/:id/360',
        layout: 'SdPageDetail + tab',
        shows: 'Tổng quan, số liệu và quan hệ gần đây. Mở thẻ Công nợ để xem hóa đơn quá hạn.',
      },
      {
        segments: ['customer', '12', 'sheet'],
        path: 'customer/:id/sheet',
        layout: 'SdPageDetail toc',
        shows: 'Hồ sơ một trang. Mục lục có liên kết sâu và bản in chứa các phần đã tải.',
      },
    ],
  },
  {
    key: 'order',
    title: 'Đơn hàng',
    summary: 'Chứng từ có dòng chi tiết và quy trình duyệt.',
    docs: ['list', 'form', 'select', 'states'],
    routes: [
      {
        segments: ['order'],
        path: 'order',
        layout: 'SdPageList',
        shows:
          'Tab trạng thái có số lượng. Chọn nhiều rồi xác nhận hàng loạt, báo kết quả từng phần, thử lại phần lỗi. Có "Tùy chỉnh hiển thị".',
      },
      {
        segments: ['order', 'create'],
        path: 'order/create',
        layout: 'SdPageForm toc',
        shows:
          'CustomerSelect hai dòng. Bảng dòng hàng nhập inline (<table>) với ProductSelect, tổng tự tính.',
      },
      {
        segments: ['order', 'create'],
        query: { lines: 'table' },
        path: 'order/create?lines=table',
        layout: 'SdPageForm toc + SdTable',
        shows:
          'Cùng form, dòng hàng dựng bằng SdTable: field size sm trong ô, xóa dòng là command, tổng ở footer.',
      },
      {
        segments: ['order', '2400', 'update'],
        path: 'order/:id/update',
        layout: 'SdPageForm toc',
        shows: 'Vẫn hiện khách hàng đã ngừng hoạt động. BE báo lỗi ngay trên dòng.',
      },
      {
        segments: ['order', '2400', 'detail'],
        query: { view: 'page' },
        path: 'order/:id/detail?view=page',
        layout: 'SdPageDetail',
        shows:
          'Gửi duyệt, Duyệt, Từ chối có lý do bắt buộc. Cột phụ là quy trình duyệt. Không có ?view=page thì mở theo "Tùy chỉnh hiển thị", mặc định là drawer.',
      },
    ],
  },
  {
    key: 'approval',
    title: 'Phê duyệt',
    summary: 'Hộp xử lý nhanh: danh sách và chi tiết cạnh nhau.',
    docs: ['split'],
    routes: [
      {
        segments: ['approval'],
        path: 'approval',
        layout: 'SdPageList + SdSplitter',
        shows: 'Danh sách và chi tiết cạnh nhau, ↑ ↓ để chuyển mục, có trạng thái trống.',
      },
      {
        segments: ['approval', '1'],
        path: 'approval/:id',
        layout: 'Route con trong vùng chi tiết',
        shows: 'Duyệt xong tự chọn mục kế. Bộ lọc và vị trí cuộn giữ nguyên.',
      },
    ],
  },
  {
    key: 'category',
    title: 'Danh mục',
    summary: 'Dữ liệu phân cấp.',
    docs: ['list', 'drawer'],
    routes: [
      {
        segments: ['category'],
        path: 'category',
        layout: 'SdPageList',
        shows:
          'Bảng cây 3 cấp, có thao tác theo dòng. Tạo danh mục con và cập nhật bằng drawer, không đổi URL.',
      },
    ],
  },
  {
    key: 'flow',
    title: 'Quy trình nhiều bước',
    summary: 'Nhập dữ liệu (ngang) và tạo đối tác (dọc, rẽ nhánh, lưu nháp).',
    docs: ['flow'],
    routes: [
      {
        segments: ['import'],
        path: 'import',
        layout: 'SdPage + SdStepper',
        shows: 'Bốn bước ngang: nguồn, ánh xạ, xem trước & xung đột, xác nhận.',
      },
      {
        segments: ['partner', 'create'],
        path: 'partner/create',
        layout: 'SdPage + SdStepper dọc',
        shows:
          'Rẽ nhánh cá nhân/doanh nghiệp. Kiểm tra trùng mã khi chuyển bước. Lưu nháp, tải lại trang vẫn khôi phục.',
      },
    ],
  },
  {
    key: 'settings',
    title: 'Cài đặt',
    summary: 'Một bản ghi, không có danh sách.',
    docs: ['form'],
    routes: [
      {
        segments: ['settings'],
        path: 'settings',
        layout: 'SdPageForm toc',
        shows: 'Nhiều section có mục lục. Footer hiện trạng thái lưu. Cảnh báo khi rời trang chưa lưu.',
      },
    ],
  },
];
