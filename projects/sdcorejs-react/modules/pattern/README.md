# `@sdcorejs/react/modules/pattern`

Màn mẫu theo entity, chạy trên Core thật với mock API. Mỗi màn là code React hoàn chỉnh trong `src/features/`. Tài liệu trong `docs/` giữ quy tắc và lý do; mọi khối code trong đó được trích từ `features/` (`npm run pattern:docs`), nên không có code minh họa tách rời code chạy thật.

Đọc theo thứ tự: README này → `docs/<pattern>.md` của loại màn cần làm → thư mục `features/<entity>/` gần nhất. Nút **Xem source** của màn mẫu hiện cả ba. Code hiện ở đó import Core từ gói `@sdcorejs/react`. Chép một feature thì chép kèm phần dùng chung mà gói không export, lấy ở [repository](https://github.com/sdcorejs/sdcorejs-react/tree/main/projects/sdcorejs-react/modules/pattern/src): `core/routing`, `core/pattern-runtime.ts`, `services`, `utils` và đoạn tương ứng của `pattern.scss`.

## Chọn pattern theo loại màn

| Loại màn | Pattern | Thành phần | Route mẫu |
| --- | --- | --- | --- |
| Danh sách có bảng | [list](docs/list.md) | `SdPageList` + `SdTable` | `product`, `order`, `customer`, `category` |
| Xem một bản ghi | [detail](docs/detail.md) | `SdPageDetail` | `product/:id/detail`, `order/:id/detail`, `customer/:id/360` |
| Hồ sơ khách hàng, nhiều quan hệ | [record-360](docs/record-360.md) | Tab Tổng quan hoặc mục lục và bản in | `customer/:id/360`, `customer/:id/sheet` |
| Tạo / cập nhật một bước | [form](docs/form.md) | `SdPageForm` (`toc` khi nhiều nhóm) | `product/create`, `order/create`, `settings` |
| Quy trình nhiều bước | [flow](docs/flow.md) | `SdPage` hẹp + `SdStepper`, nút bước ở footer | `import`, `partner/create` |
| Xem / sửa ngay trên danh sách | [drawer](docs/drawer.md) | `SdSideDrawer` dựng khi mở, không đổi URL | `customer`, `category` |
| Xử lý nhanh từng mục | [split](docs/split.md) | `SdPageList detail="none"` + `SdSplitter` | `approval` |
| Chọn entity / enum | [select](docs/select.md) | wrapper `<Entity>Select` của feature sở hữu entity | `ProductSelect`, `CustomerSelect` |
| Hiện quan hệ theo ID | [relation](docs/relation.md) | `useResource` + `cachedDetail(id)` | tên sản phẩm, điện thoại khách |
| Nút ở header | [header-actions](docs/header-actions.md) | `headerRight`, menu của `SdButton` | `product` (menu Nhập/Xuất) |
| Đang tải, rỗng, lỗi, thiếu quyền | [states](docs/states.md) | `SdTable`, `SdDataState`, `PatternRecord`, quyền của route | mọi route |

Không có loại màn phù hợp: dùng `SdPage` và ghép các pattern trên. Có màn thứ ba cùng loại mới tách thành component hoặc pattern riêng.

## Gắn vào ứng dụng

Dựng `SdPatternRoutes` cho mọi địa chỉ dưới một đường dẫn, bên trong `SdPatternProvider`, trong một phần tử có chiều cao:

```tsx
<SdPatternProvider configuration={{ mockApi: true }}>
  <SdPatternRoutes basePath="/pattern" />
</SdPatternProvider>
```

Địa chỉ và điều hướng lấy từ `SdNavigationProvider` của ứng dụng, nên dùng được với mọi router. Mock API chỉ trả lời request của màn mẫu; vai trò và quyền mẫu cũng chỉ có dưới `SdPatternProvider`, không đụng tới quyền của ứng dụng. `mockApi: false` + `apiBaseUrl` cho service gọi API thật. Lỗi tải bản ghi (404, 403, mất kết nối) hiện ngay tại chỗ kèm nút quay về danh sách, hoặc do `renderFailure` vẽ; `forbiddenUrl` là trang mở khi vai trò thiếu quyền vào route.

Thanh công cụ dưới cùng của `/pattern` (vai trò, độ trễ, lỗi giả lập, khôi phục dữ liệu, xem source) và drawer "Tùy chỉnh hiển thị" của `/pattern/order` thuộc `core/pattern-shell`, không phải code của feature: không chép sang màn thật.

## Cấu trúc một feature

```text
features/<entity>/
  routes.tsx                    các route của feature, quyền, trang con
  services/<entity>.model.ts    DTO, Req, const/enum, badge
  services/<entity>.service.ts  gọi API qua BaseApiService; không biết có mock hay không
  pages/<tên>.page.tsx          trang có route
  components/                   -form, -view, -select, -record, *-drawer của entity (drawer không có route)
```

Tên feature đã có trong đường dẫn, không lặp lại trong tên file bên trong. Dựng feature mới: chép thư mục entity gần nhất rồi đổi tên.

Phần dùng chung cho các feature: `core/routing` (route, tải bản ghi, địa chỉ), `core/pattern-runtime` (`useApiService`), `services` (gọi API, đếm thay đổi, cache quan hệ) và `utils` (`useRecordForm`, `useFormDrawer`, `useResource`, lỗi API). Ứng dụng thật thay `usePatternRouter` bằng router của mình và `useApiService` bằng cách cấp service của mình.

## Quyết định đã chốt

| Mã | Quyết định |
| --- | --- |
| E1 | Danh sách vừa khít màn hình, không có scrollbar ngoài; chỉ vùng dữ liệu của bảng cuộn. Feature không viết chiều cao hay SCSS cho danh sách. |
| E2 | `backLink` hiện nút ← trước title; title, mô tả và tối đa hai badge truyền qua props. |
| E3 | Nút Lưu của trang nằm ở `headerRight`; drawer và flow đặt nút ở footer. |
| E4 | Drawer chỉ đóng bằng X (cùng Esc, backdrop); không có nút Đóng/Hủy thường trực. |
| E5 | Dùng "Cập nhật <entity>", không dùng "Chỉnh sửa". |
| E6 | Mỗi field chỉ một chỗ lọc: một ô của Search bar (`filter.search.filters`) hoặc filter dưới cột. Từ khóa và các ô của Search bar nằm chung một hàng. |
| E7 | Giữ mặc định `hideInlineFilter: false`; màn ít dữ liệu dùng `'auto'`; không dùng `true`. |
| E8 | Flow là pattern: `SdPage` + `SdStepper`, giữ dữ liệu khi đổi bước. |
| E9 | Drawer 480px mặc định, 600px cho chi tiết và form thường, tối đa 800px. |
| E10 | Code trong tài liệu được trích từ `features/`; khối lệch code thì kiểm tra trong CI thất bại. |
| E11 | Tài liệu không ghi chú theo version; khác biệt giữa version ghi ở CHANGELOG. |
| E12 | `features/*` dùng cùng tên thư mục với bản Angular, để hai bên đối chiếu được. |
| E13 | Sau lưu: trang sang chi tiết, drawer đóng và danh sách tải lại. Lưu lỗi: focus field lỗi đầu tiên, lỗi API gắn vào field. Xóa, duyệt, từ chối, mọi tác vụ đổi trạng thái đều hỏi xác nhận, cả từng bản ghi lẫn hàng loạt; hàng loạt báo kết quả từng phần và cho thử lại phần lỗi. |
| E14 | Màn đọc query param của chính nó từ địa chỉ hiện tại mỗi lần vẽ, không đọc một lần lúc mở. Bản ghi cần tab riêng thì định danh nằm trong path. Bảng, tab, anchor, thanh view muốn giữ state qua link thì bật `syncQueryParams` (cần `autoId`), không tự ghi query. |

## Mã quyền

`PATTERN_<ENTITY>_<R|C|U|D>_<ACTION>`: R đọc, C tạo, U đổi một bản ghi (cập nhật và mọi tác vụ trạng thái), D xóa. Feature ghi thẳng mã trong `permission` của route và của `SdPermission`; vai trò mẫu (Quản trị, Nhân viên không xóa không duyệt, Chỉ xem) nằm trong `core/permission`.

## Đóng góp

Thêm hoặc sửa một màn mẫu:

- [ ] Route trong `features/<entity>/routes.tsx` và dòng trong mục lục `/pattern` (`core/pattern-shell/catalog`).
- [ ] Resource của mock API trong `core/mock-api/resources`, seed cố định.
- [ ] Mã quyền mới có trong `core/permission/pattern-permission.ts`; mã không còn dùng thì xóa.
- [ ] Tài liệu trong `docs/` trỏ tới file của feature bằng marker `@source`; chạy `npm run pattern:docs` (cập nhật cả nội dung của nút Xem source).
- [ ] Feature chỉ import phần công khai của Core: `pattern:docs` báo lỗi khi một đường dẫn không có trong `exports` của gói.
- [ ] Playwright cho route trong `e2e/pattern.spec.ts`.
- [ ] Quy tắc review: không có chiều cao hay `overflow` tự viết trong danh sách, không có `hideInlineFilter: true`, không có nút Đóng thường trực trong drawer, không có chữ "Chỉnh sửa".
