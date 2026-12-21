# SDCoreJS React

Core UI React using Ant Design. Thư viện `@sdcorejs/react` dùng React 19, TypeScript strict và Ant Design 6. Bố cục, API và hành vi đối chiếu với Core Angular v19. Giao diện theo ngôn ngữ thiết kế riêng của SD trên nền Ant Design, với nhãn rời phía trên ô nhập. Xem [quy ước giao diện và kiểm thử](docs/conventions/react-controls.md). Phiên bản 1.0.0 đã sẵn sàng trên `main`. [Phát hành](docs/release.md) mô tả bản beta đầu tiên lên npm và cách CI publish các bản sau bằng trusted publishing.

[Showcase trên GitHub Pages](https://sdcorejs.github.io/sdcorejs-react/) · [Cài đặt từ npm](README.npm.md) · [Phạm vi tương thích](docs/parity/known-differences.md)

## Chạy thử

Dùng Node.js 24 và npm 11. Tại thư mục gốc, chạy lần lượt các lệnh sau. Mở địa chỉ do Vite in ra. Trang mặc định là SdButton.

```sh
npm ci
npm run dev
```

| Đường dẫn | Nội dung |
| --- | --- |
| `/#start`, `/#configuration`, `/#theme`, `/#i18n` | Cài đặt, cấu hình, theme và bản dịch |
| `/#button`, `/#input`, `/#inline-text`, `/#operator` | Playground, mã nguồn, API, sự kiện và phương thức |
| `/#search-field` | Lọc theo từ khóa và xử lý yêu cầu xóa |
| `/#scan-input` | Nhận mã kiện hàng, kiểm tra trùng và hoàn tác trong lịch sử cục bộ |
| `/#chip-calendar` | Chọn nhiều ngày, di chuyển theo tháng và giữ ngày cố định |
| `/#chip` | Dán nhiều chủ đề, kiểm tra mục trùng và xóa có điều kiện |
| `/#select`, `/#tree-select`, `/#autocomplete`, `/#input-number` | Tìm kiếm và cập nhật model |
| `/#label`, `/#date`, `/#date-range`, `/#datetime`, `/#time`, `/#time-range` | Liên kết nhãn, nhập ngày giờ, đặt bước phút và kiểm tra khoảng giờ |
| `/#table`, `/#tree` | Lọc, phân trang và chọn dữ liệu |
| `/#modal`, `/#side-drawer`, `/#services` | Xác nhận đóng, hủy yêu cầu và lỗi mạng mô phỏng |
| `/#booking` | Kiểm tra lịch học, chọn giảng viên, đổi chế độ và xem dữ liệu của biểu mẫu |
| `/#customers`, `/#products` | Tạo, chỉnh sửa, xác nhận xóa và bỏ thay đổi trong bộ dữ liệu mẫu |
| `/#angular`, `/#parity` | Chuyển đổi API và đối chiếu từng export |

Nhấn Ctrl hoặc Command + K để tìm trang. Mỗi ví dụ import từ gói đã build. Chạy lại `npm run build:lib` khi thay đổi thư viện trong lúc phát triển.

## Tài liệu

- [Cài đặt gói và ví dụ biểu mẫu](README.npm.md) · [Cấu hình, theme và i18n](projects/sdcorejs-react/core/README.md)
- [Các component và form control](docs/component-index.md) · [Dịch vụ](projects/sdcorejs-react/services/README.md) · [Quản lý khách hàng và sản phẩm](docs/architecture/business-examples.md) · [Lịch đào tạo](docs/architecture/training-form.md)
- [Kiến trúc](docs/architecture/overview.md) · [Ánh xạ Angular sang React](docs/conventions/angular-react-mapping.md) · [Hướng dẫn đóng góp](CONTRIBUTING.md)
- [Lộ trình](docs/roadmap/MASTER-PLAN.md) · [Đồng bộ Angular](docs/conventions/angular-sync-workflow.md) · [Khác biệt](docs/parity/known-differences.md)
- [Khôi phục Cloud](docs/cloud-recovery.md) · [Hướng dẫn cho agent](AGENTS.md) · [Phát hành](docs/release.md) · [Thay đổi](CHANGELOG.md)

Xem [báo cáo kiểm thử alpha](docs/roadmap/ALPHA-AUDIT.md) và [tiến độ từng giai đoạn](docs/roadmap/MASTER-PLAN.md).

## Kiểm tra

Cài Chromium cho Playwright nếu máy chưa có Chromium. Có thể chỉ định đường dẫn thực thi qua biến môi trường CHROMIUM_PATH.

```sh
npx playwright install chromium
npm run verify
npm run test:coverage
npm run parity:report -- --offline
```

`npm run verify` chạy kiểm tra kiểu, ESLint, Prettier, Vitest, build thư viện và showcase, cài tarball độc lập, SSR, kiểm tra manifest và Playwright kèm axe. Bước so sánh offline dùng snapshot có sẵn. Khi có bản Angular đặt cạnh repo này, chạy thêm `npm run parity:check -- --live`.

Bản build thành công chỉ xác nhận phạm vi đã kiểm thử. Xem trạng thái từng mục trong [manifest](docs/parity/angular-baseline.json). Nội dung theo [giấy phép MIT](LICENSE).
