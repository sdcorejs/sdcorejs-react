---
artifact_id: handoff-react-visual-language
artifact_kind: handoff
change_ref: react-visual-language
source_spec: .sdcorejs/specs/react/2026-12-16-visual-language.md
source_plan: .sdcorejs/plans/react/2026-12-16-visual-language.md
commit_policy: with-change
owner: sdcorejs-git
---
# Handoff · Ngôn ngữ thiết kế SD cho @sdcorejs/react

Phần này đã merge vào `main` ngày 2026-12-17. Việc đang làm nằm trên nhánh `codex/core-react-roadmap`, xem [biên bản mới nhất](../../docs/react/2026-12-18-p09-pages-visual-language.md). Tệp này giữ lại bản thiết kế và các điểm còn mở của giao diện. Chi tiết kỹ thuật và kết quả kiểm tra nằm trong [biên bản thực hiện](../../docs/react/2026-12-16-visual-language.md).

| Mục | Giá trị |
| --- | --- |
| Nhánh | `feat/react-visual-language`, tách từ `main` tại `36b47d9` |
| Trạng thái | Đã merge vào `main` tại `5867064` |
| Chủ dự án đã duyệt | [Bản thiết kế](#bản-thiết-kế). Chưa duyệt spec, plan, biên bản và giao diện đã dựng. |
| Showcase trên GitHub Pages | Đã triển khai lại ngày 2026-12-18, lần cuối từ `deef0be` trên nhánh roadmap, có viền focus mới của ô nhập. Xem [biên bản deploy](../../docs/react/2026-12-18-p09-pages-visual-language.md). |

## Bản thiết kế

[Mở canvas thiết kế](https://claude.ai/artifact/Jry1yYNs2mWqjY2ueVjV3o). Link này chỉ mở được bằng tài khoản claude.ai của chủ dự án. Ảnh của cả 10 bảng có sẵn trong repo, nên agent không cần mở canvas.

| Ảnh | Nội dung | Trang showcase để so sánh |
| --- | --- | --- |
| [customers-desktop-light](../../design/exports/png/visual-language/customers-desktop-light.png) | Khách hàng, bảng dữ liệu | `/#customers` |
| [customers-desktop-dark](../../design/exports/png/visual-language/customers-desktop-dark.png) | Khách hàng, chế độ tối | `/#customers` |
| [customers-phone](../../design/exports/png/visual-language/customers-phone.png) | Danh sách trên điện thoại | `/#customers` |
| [booking-form-errors](../../design/exports/png/visual-language/booking-form-errors.png) | Lịch đào tạo, biểu mẫu có lỗi | `/#booking` |
| [form-phone](../../design/exports/png/visual-language/form-phone.png) | Biểu mẫu trên điện thoại | `/#booking` |
| [foundations](../../design/exports/png/visual-language/foundations.png) | Màu, chữ, chiều cao, bo góc, độ nổi, focus | Mọi trang |
| [actions-and-status](../../design/exports/png/visual-language/actions-and-status.png) | Nút, trạng thái, thông báo, trước và sau | Trang của từng component |
| [fields-and-choices](../../design/exports/png/visual-language/fields-and-choices.png) | Ô nhập và lựa chọn, trước và sau | Trang của từng component |
| [pickers-modal-table](../../design/exports/png/visual-language/pickers-modal-table.png) | Bộ chọn, modal và bảng, trước và sau | Trang của từng component |
| [component-review](../../design/exports/png/visual-language/component-review.png) | Kết quả review 37 component trên bản cũ | Không có |

Đây là ảnh thiết kế, không phải ảnh chụp giao diện đã dựng. Các ô ghi “Hiện tại” là giao diện cũ, trước nhánh này. Khi ảnh và code khác nhau, xem [Cần quyết định](#cần-quyết-định) và [Chưa làm hoặc chưa kiểm tra](#chưa-làm-hoặc-chưa-kiểm-tra) trước khi sửa. Nguồn và mã băm của ảnh nằm ở [hồ sơ thiết kế](../../docs/design/visual-language.md).

## Lấy về máy bàn

Cần Node.js 24 và npm 11. Nếu chưa có repo:

```sh
git clone https://github.com/sdcorejs/sdcorejs-reactjs.git
cd sdcorejs-reactjs
```

Nếu đã có repo, chạy `git status` trước để chắc không còn thay đổi dở. Sau đó:

```sh
git fetch origin
git switch --track origin/codex/core-react-roadmap
npm ci
npm run dev
```

Phải chạy `npm ci` vì showcase có thêm gói `@fontsource/ibm-plex-sans`. Mở địa chỉ do Vite in ra.

## Việc tiếp theo

1. Xem giao diện đã dựng. Bắt đầu với `/#customers`, `/#products`, `/#booking`, `/#table`, `/#date-range`, `/#time` và `/#tree-select`, ở máy tính và điện thoại, chế độ sáng và tối.
2. Ghi lại chỗ chưa ưng, sửa trên `codex/core-react-roadmap`. Giá trị màu, cỡ và bo góc nằm ở `projects/sdcorejs-react/assets/theme.ts`. Quy tắc nằm ở [React controls](../../../docs/conventions/react-controls.md#visual-language).
3. Làm tiếp lộ trình theo [biên bản mới nhất](../../docs/react/2026-12-17-p04-structure.md#next-task). CI chạy khi push lên `codex/core-react-roadmap` hoặc khi có pull request.
4. Để bảng, query bar và query builder sau cùng, vì chủ dự án đang cải tiến chúng ở bản Angular.

## Cần quyết định

- Checkbox cỡ vừa và lớn là 16 và 20 px theo thiết kế mới. Angular là 18 và 22 px.
- `SdButton` mặc định là `md`, trước đây là `sm`. Ứng dụng đang dùng sẽ thấy nút lớn hơn.

## Chưa làm hoặc chưa kiểm tra

- Chưa thử Firefox, Safari, thiết bị thật và trình đọc màn hình.
- Kiểm tra đã chạy trên Node.js 26. Chưa chạy trên Node.js 24.
- Danh sách của `SdSelect` chưa có dấu tích ở mục đang chọn. Mục đó chỉ có nền và chữ đậm hơn.
- Trong ví dụ Sản phẩm, ô Đơn giá hiện `420,000` còn bảng hiện theo kiểu Việt Nam `420.000`. `SdInputNumber` dùng cấu hình `format.number`, mặc định là `1,234,567.89`, còn bảng dùng ngôn ngữ đang chọn. Muốn giống nhau thì đặt `format.number` trong cấu hình của showcase.
- Trong ví dụ Khách hàng và Sản phẩm, bật hoặc tắt Chỉ xem sẽ xóa bộ lọc đang đặt, vì bảng nhận một `option` mới.
- Bộ lọc đã lưu và cấu hình cột của bảng Angular chưa được chuyển sang.

## Chạy lại kiểm tra

```sh
npx playwright install chromium
npm run verify
```

- Trên Windows, `format:check` có thể báo lỗi vì CRLF. Dùng `npx prettier --check --end-of-line auto .` để kiểm tra phần còn lại.
- Nếu máy chậm làm unit test hết giờ, chạy `npx vitest run --testTimeout=60000`.
- Để dùng Chrome có sẵn, đặt biến môi trường `CHROMIUM_PATH` là đường dẫn tới tệp chạy của Chrome.
- Nếu `test:consumer` báo `ERESOLVE` với `@types/react`, bộ nhớ đệm npm đã cũ. Chạy `npm view @types/react --prefer-online` rồi thử lại.

## Giao cho agent

Agent trên máy bàn không có lịch sử trò chuyện và bộ nhớ của phiên trước. Yêu cầu nó đọc `AGENTS.md`, tệp này và biên bản thực hiện, rồi xem ảnh trong mục [Bản thiết kế](#bản-thiết-kế) trước khi sửa.
