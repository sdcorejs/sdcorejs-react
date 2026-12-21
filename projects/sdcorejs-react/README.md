# @sdcorejs/react

Thư viện React 19 và TypeScript cho ứng dụng nghiệp vụ dùng Ant Design 6.

## Cài đặt

Trong dự án React 19 đã có `react` và `react-dom`, cài gói cùng Ant Design 6.

```sh
npm install @sdcorejs/react antd@^6.7.4
```

Gói ESM cung cấp khai báo TypeScript. Import CSS một lần ở đầu ứng dụng. Đặt provider tại vị trí có thể chứa phần tử div. Có thể import từ gói chính hoặc đường dẫn riêng của từng tính năng.

Giao diện được thiết kế cho phông IBM Plex Sans. Gói không kèm phông. Ứng dụng tự nạp phông, ví dụ bằng `@fontsource/ibm-plex-sans` với các tập `latin`, `latin-ext` và `vietnamese`, độ đậm 400, 500, 600 và 700. Khi chưa nạp, trình duyệt dùng phông hệ thống.

```tsx
import { useState } from 'react'
import { SdCoreProvider, useSdForm } from '@sdcorejs/react'
import { SdInput } from '@sdcorejs/react/forms/input'
import { SdButton } from '@sdcorejs/react/components/button'
import '@sdcorejs/react/assets/css/sd-core.css'

function Customer({ save }: { save: (name: string) => void }) {
  const form = useSdForm()
  const [name, update] = useState<string | null>(null)
  return (
    <form noValidate onSubmit={event => {
      event.preventDefault()
      form.markAllAsTouched()
      if (form.valid && name?.trim()) save(name.trim())
    }}>
      <SdInput form={form} name="name" label="Tên khách hàng"
        required model={name} onModelChange={update} />
      <SdButton title="Lưu" type="fill" htmlType="submit" color="primary" />
    </form>
  )
}

export function App() {
  return (
    <SdCoreProvider configuration={{ language: 'vi', theme: 'light' }}>
      <Customer save={name => console.log(name)} />
    </SdCoreProvider>
  )
}
```

## Cấu hình

- `useSdConfiguration()` trả về cấu hình đã áp dụng cho cây con. Gán đối tượng cấu hình mới khi thay đổi.
- `useSdI18n()` cung cấp hàm `t` kiểm tra khóa dịch. Các ngôn ngữ hiện có gồm vi, en, ja, ko và zh. Mặc định là vi. Cả năm bộ thông điệp đều được tải cùng provider.
- `useSdTheme()` đọc chế độ sáng hoặc tối và các biến giao diện. Với portal tự tạo, bảo đảm biến CSS có hiệu lực ở nơi hiển thị.
- `SdServicesProvider` cấp API, cache, lưu trữ và trạng thái tải theo phạm vi. Nó cũng hiển thị thông báo, câu hỏi xác nhận và cảnh báo chưa lưu. Đặt nó bên trong `SdCoreProvider`. Dùng cấu hình ổn định và namespace riêng theo tài khoản. Dọn dẹp các handle do ứng dụng tạo khi ngừng sử dụng.
- `interceptors` của `SdServicesProvider` báo mất mạng, bảo trì, hết phiên, hoặc gắn thêm header cho mọi yêu cầu. `useSdGlobalErrorHandler()` xử lý lỗi chưa nơi nào xử lý.

## Xuất và đọc Excel

`SdExcelService` nằm ở đường dẫn riêng `@sdcorejs/react/services/excel` và cần gói `exceljs`. Chỉ cài khi ứng dụng dùng Excel.

```sh
npm install exceljs@npm:exceljs-lts@4.5.6
```

`exceljs` còn kéo theo bản cũ của `unzipper` và `glob` mà `npm audit` cảnh báo. [Tài liệu Excel](https://github.com/sdcorejs/sdcorejs-react/blob/main/projects/sdcorejs-react/services/excel/sd-excel.md#security-notice-for-the-excel-package) ghi cách chọn bản đã vá.

## Từ Angular sang React

Truyền `model` và xử lý `onModelChange` ở component cha. `onSdChange` là sự kiện nghiệp vụ riêng. Không cập nhật cùng một giá trị từ cả hai hàm. `form.reset()` đặt lại trạng thái tương tác. Ứng dụng quản lý giá trị ban đầu. Với nút, dùng `type` cho hình thức và `htmlType` cho hành vi của biểu mẫu. Với bảng, giữ tham chiếu `option` ổn định để tránh đọc lại khi render.

Xem [showcase](https://sdcorejs.github.io/sdcorejs-react/), [mã nguồn](https://github.com/sdcorejs/sdcorejs-react) và [các khác biệt đã biết](https://github.com/sdcorejs/sdcorejs-react/blob/main/docs/parity/known-differences.md) trước khi tích hợp. Giấy phép MIT.
