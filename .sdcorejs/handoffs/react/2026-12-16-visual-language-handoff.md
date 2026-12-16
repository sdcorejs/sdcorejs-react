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

Đọc tệp này trước khi làm tiếp trên máy khác. Chi tiết kỹ thuật và kết quả kiểm tra nằm trong [biên bản thực hiện](../../docs/react/2026-12-16-visual-language.md).

| Mục | Giá trị |
| --- | --- |
| Nhánh | `feat/react-visual-language`, tách từ `main` tại `36b47d9` |
| Trạng thái | Code xong, kiểm tra tự động đều đạt, chưa merge vào `main` |
| Chủ dự án đã duyệt | Bản thiết kế trên canvas. Chưa duyệt spec, plan, biên bản và giao diện đã dựng. |
| Showcase trên GitHub Pages | Vẫn là giao diện cũ. Chưa triển khai lại. |

## Lấy về máy bàn

Cần Node.js 24 và npm 11. Nếu chưa có repo:

```sh
git clone https://github.com/sdcorejs/sdcorejs-reactjs.git
cd sdcorejs-reactjs
```

Nếu đã có repo, chạy `git status` trước để chắc không còn thay đổi dở. Sau đó:

```sh
git fetch origin
git switch --track origin/feat/react-visual-language
npm ci
npm run dev
```

Phải chạy `npm ci` vì showcase có thêm gói `@fontsource/ibm-plex-sans`. Mở địa chỉ do Vite in ra.

## Việc tiếp theo

1. Xem giao diện đã dựng. Bắt đầu với `/#customers`, `/#products`, `/#booking`, `/#table`, `/#date-range`, `/#time` và `/#tree-select`, ở máy tính và điện thoại, chế độ sáng và tối.
2. Ghi lại chỗ chưa ưng, sửa ngay trên nhánh này. Giá trị màu, cỡ và bo góc nằm ở `projects/sdcorejs-react/assets/theme.ts`. Quy tắc nằm ở [React controls](../../../docs/conventions/react-controls.md#visual-language).
3. Mở pull request vào `main` khi đã ưng. CI chỉ chạy khi có pull request, hoặc khi push lên `codex/core-react-roadmap`. Push lên nhánh này không chạy CI.
4. Merge trước khi giao việc giao diện mới cho Astra. `codex/core-react-roadmap` vẫn theo quy tắc cũ là giữ giao diện mặc định của Ant, nên dễ xung đột.
5. Sau đó quay lại lộ trình tại P03-021.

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

Agent trên máy bàn không có lịch sử trò chuyện và bộ nhớ của phiên trước. Yêu cầu nó đọc `AGENTS.md`, tệp này và biên bản thực hiện trước khi sửa. Canvas thiết kế nằm trong tài khoản claude.ai của chủ dự án và không có bản sao trong repo.
