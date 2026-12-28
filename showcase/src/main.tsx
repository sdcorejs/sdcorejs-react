import { lazy, Suspense, StrictMode, useEffect, useState, useRef, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { SdCoreProvider } from '@sdcorejs/react';
import meta from 'virtual:sd-api';
import { GithubOutlined } from '@ant-design/icons';
import {
  IconArrowRight,
  IconBarcode,
  IconBook,
  IconBot,
  IconCalendar,
  IconCalendarRange,
  IconChevronRight,
  IconCircleCheck,
  IconCode,
  IconGitBranch,
  IconGlobe,
  IconHistory,
  IconImage,
  IconKanban,
  IconLayoutGrid,
  IconLightbulb,
  IconMapPin,
  IconMenu,
  IconMonitor,
  IconMoon,
  IconNetwork,
  IconPenLine,
  IconPrinter,
  IconSearch,
  IconSlidersVertical,
  IconSquarePen,
  IconSun,
  IconTruck,
  IconX,
} from './icons.js';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-ext-400.css';
import '@fontsource/ibm-plex-sans/vietnamese-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-ext-500.css';
import '@fontsource/ibm-plex-sans/vietnamese-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-ext-600.css';
import '@fontsource/ibm-plex-sans/vietnamese-600.css';
import '@fontsource/ibm-plex-sans/latin-700.css';
import '@fontsource/ibm-plex-sans/latin-ext-700.css';
import '@fontsource/ibm-plex-sans/vietnamese-700.css';
import { choices } from './fields';
import { LabelDemo } from './label';
import { editors } from './editors';
import { displayPages } from './displays';
import { InlineTextDemo } from './inline-text';
import { ButtonDemo, InputDemo } from './demos';
import { guides, repo, sourceOf } from './library';
import { remember, remembered, usePlace } from './place';
import { find } from './search';
import { Setup } from './setup';
import { Contents } from './toc';
import { Configuration, Locales, Migration, Parity, Start, Theme } from './guides';
import '@sdcorejs/react/assets/css/sd-core.css';
import './style.scss';

type Page = {
  path: string;
  name: string;
  group: string;
  icon: ComponentType;
  description: string;
  example: ComponentType;
};
const pages: Page[] = [
  {
    path: 'start',
    name: 'Bắt đầu',
    group: 'Hướng dẫn',
    icon: IconBook,
    description: 'Cài đặt và dùng SDCoreJS trong ứng dụng React.',
    example: Start,
  },
  {
    path: 'configuration',
    name: 'Cấu hình',
    group: 'Hướng dẫn',
    icon: IconSlidersVertical,
    description: 'Thiết lập cấu hình cho từng phần của ứng dụng.',
    example: Configuration,
  },
  {
    path: 'theme',
    name: 'Giao diện',
    group: 'Hướng dẫn',
    icon: IconLightbulb,
    description: 'Chuyển giữa chế độ sáng và tối hoặc tùy chỉnh bảng màu.',
    example: Theme,
  },
  {
    path: 'i18n',
    name: 'Ngôn ngữ',
    group: 'Hướng dẫn',
    icon: IconGlobe,
    description: 'Dùng khóa dịch có kiểm tra kiểu trong năm ngôn ngữ.',
    example: Locales,
  },
  {
    path: 'forms',
    name: 'Biểu mẫu',
    group: 'Hướng dẫn',
    icon: IconSquarePen,
    description: 'Gom các trường vào một biểu mẫu, kiểm tra khi lưu và hiện lỗi từ máy chủ.',
    example: lazy(() => import('./forms').then((m) => ({ default: m.FormsGuide }))),
  },
  {
    path: 'button',
    name: 'SdButton',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description:
      'Kích hoạt một hành động bằng chuột hoặc bàn phím. Tùy chỉnh kiểu dáng, màu sắc và trạng thái tải.',
    example: ButtonDemo,
  },
  ...displayPages,
  {
    path: 'view',
    name: 'SdView',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description: 'Hiển thị một giá trị chỉ đọc kèm nhãn, liên kết hoặc nội dung riêng.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.ViewDemo }))),
  },
  {
    path: 'section',
    name: 'SdSection',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description: 'Gom thông tin liên quan vào một khối có tiêu đề, thao tác và phần thu gọn.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.SectionDemo }))),
  },
  {
    path: 'breadcrumb',
    name: 'SdBreadcrumb',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description: 'Cho biết vị trí của trang và đường quay về các cấp trên.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.BreadcrumbDemo }))),
  },
  {
    path: 'tab',
    name: 'SdTabGroup',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description: 'Chuyển giữa các nội dung cùng cấp mà không rời trang.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.TabDemo }))),
  },
  {
    path: 'tab-router',
    name: 'SdTabRouterOutlet',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description: 'Mở mỗi trang trong một tab và giữ nguyên nội dung khi chuyển qua lại.',
    example: lazy(() => import('./tabs').then((m) => ({ default: m.TabRouterPage }))),
  },
  {
    path: 'layout',
    name: 'SdLayout',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description: 'Khung của cả ứng dụng: menu theo quyền, tài khoản, chọn cửa hàng và vùng của trang.',
    example: lazy(() => import('./layout').then((m) => ({ default: m.LayoutPage }))),
  },
  {
    path: 'page',
    name: 'SdPage',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description: 'Khung của một trang: đầu trang, vùng cuộn, cột phụ và hàng nút ở cuối.',
    example: lazy(() => import('./pages').then((m) => ({ default: m.PageDemo }))),
  },
  {
    path: 'page-list',
    name: 'SdPageList',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description:
      'Trang danh sách có bảng vừa khít cửa sổ, và trang chi tiết thay chỗ hoặc mở trong ngăn kéo.',
    example: lazy(() => import('./pages').then((m) => ({ default: m.PageListDemo }))),
  },
  {
    path: 'stepper',
    name: 'SdStepper',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description: 'Dẫn người dùng qua từng bước của một quy trình.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.StepperDemo }))),
  },
  {
    path: 'splitter',
    name: 'SdSplitter',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description: 'Chia màn hình thành các vùng có thể kéo rộng, thu hẹp hoặc ẩn đi.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.SplitterDemo }))),
  },
  {
    path: 'anchor',
    name: 'SdAnchor',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description: 'Đi nhanh tới từng mục của một nội dung dài.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.AnchorDemo }))),
  },
  {
    path: 'quick-action',
    name: 'SdQuickAction',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description: 'Đưa ra thao tác cho những dòng vừa chọn.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.QuickActionDemo }))),
  },
  {
    path: 'job-progress',
    name: 'SdJobProgress',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description: 'Theo dõi một công việc chạy lâu trên máy chủ.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.JobProgressDemo }))),
  },
  {
    path: 'window',
    name: 'SdWindow',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description: 'Mở chi tiết bên cạnh trang mà vẫn thao tác được với trang.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.WindowDemo }))),
  },
  {
    path: 'modal',
    name: 'SdModal',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description: 'Mở hộp thoại và kiểm tra điều kiện trước khi đóng.',
    example: lazy(() => import('./overlays').then((m) => ({ default: m.ModalDemo }))),
  },
  {
    path: 'side-drawer',
    name: 'SdSideDrawer',
    group: 'Thành phần',
    icon: IconLayoutGrid,
    description: 'Hiển thị bảng bên mà vẫn giữ nguyên nội dung trang bên dưới.',
    example: lazy(() => import('./overlays').then((m) => ({ default: m.DrawerDemo }))),
  },
  {
    path: 'operator',
    name: 'SdOperator',
    group: 'Thành phần',
    icon: IconSlidersVertical,
    description: 'Chọn điều kiện lọc độc lập hoặc ở đầu trường nhập liệu.',
    example: lazy(() => import('./operator')),
  },
  {
    path: 'table',
    name: 'SdTable',
    group: 'Dữ liệu',
    icon: IconLayoutGrid,
    description: 'Lọc khách hàng, sắp xếp theo tên và chọn bản ghi trên nhiều trang.',
    example: lazy(() => import('./data').then((mod) => ({ default: mod.TableDemo }))),
  },
  {
    path: 'query-bar',
    name: 'SdQueryBar',
    group: 'Dữ liệu',
    icon: IconSearch,
    description: 'Gom mọi bộ lọc vào một ô nhập: chọn trường, sửa chip và lưu bộ lọc hay dùng.',
    example: lazy(() => import('./filters').then((mod) => ({ default: mod.QueryBarDemo }))),
  },
  {
    path: 'query-builder',
    name: 'SdQueryBuilder',
    group: 'Dữ liệu',
    icon: IconSlidersVertical,
    description: 'Dựng nhóm điều kiện AND / OR lồng nhau và xem lại dưới dạng câu truy vấn.',
    example: lazy(() => import('./filters').then((mod) => ({ default: mod.QueryBuilderDemo }))),
  },
  {
    path: 'view-tabs',
    name: 'SdViewTabs',
    group: 'Dữ liệu',
    icon: IconSlidersVertical,
    description: 'Các danh sách có sẵn và của riêng người dùng, đặt trên một bảng.',
    example: lazy(() => import('./order-views').then((m) => ({ default: m.ViewTabsPage }))),
  },
  {
    path: 'tree',
    name: 'SdTree',
    group: 'Dữ liệu',
    icon: IconGitBranch,
    description: 'Mở từng nhánh và chọn các địa điểm trong cấu trúc phân cấp.',
    example: lazy(() => import('./data').then((mod) => ({ default: mod.TreeDemo }))),
  },
  {
    path: 'input',
    name: 'SdInput',
    group: 'Biểu mẫu',
    icon: IconSquarePen,
    description: 'Nhập văn bản, kiểm tra dữ liệu và theo dõi sự kiện khi thay đổi giá trị.',
    example: InputDemo,
  },
  {
    path: 'inline-text',
    name: 'SdInlineText',
    group: 'Biểu mẫu',
    icon: IconSquarePen,
    description: 'Sửa trực tiếp trong dòng và theo dõi sự kiện bàn phím.',
    example: InlineTextDemo,
  },
  {
    path: 'label',
    name: 'SdLabel',
    group: 'Biểu mẫu',
    icon: IconSquarePen,
    description: 'Liên kết nhãn với ô nhập và cung cấp trợ giúp bằng bàn phím.',
    example: LabelDemo,
  },
  ...choices,
  ...editors,
  {
    path: 'upload-file',
    name: 'SdUploadFile',
    group: 'Tệp và tài liệu',
    icon: IconBook,
    description: 'Chọn, kéo thả và sắp xếp tệp, rồi gửi lên máy chủ khi lưu.',
    example: lazy(() => import('./files').then((m) => ({ default: m.UploadPage }))),
  },
  {
    path: 'import-excel',
    name: 'SdImportExcel',
    group: 'Tệp và tài liệu',
    icon: IconBook,
    description: 'Đọc tệp Excel, chỉ ra dòng sai và nhận những dòng đúng.',
    example: lazy(() => import('./files').then((m) => ({ default: m.ImportPage }))),
  },
  {
    path: 'file-explorer',
    name: 'SdFileExplorer',
    group: 'Tệp và tài liệu',
    icon: IconBook,
    description: 'Duyệt thư mục và tệp: tìm, xem, tải lên, tải xuống, chia sẻ và di chuyển.',
    example: lazy(() => import('./explorer').then((m) => ({ default: m.ExplorerPage }))),
  },
  {
    path: 'preview-pdf',
    name: 'SdPreviewPdf',
    group: 'Tệp và tài liệu',
    icon: IconBook,
    description: 'Xem tài liệu PDF: tìm chữ, mục lục, phóng to, xoay và in.',
    example: lazy(() => import('./files').then((m) => ({ default: m.PdfPage }))),
  },
  {
    path: 'preview-image',
    name: 'SdPreviewImage',
    group: 'Tệp và tài liệu',
    icon: IconBook,
    description: 'Xem một bộ ảnh, phóng to, xoay và tải ảnh.',
    example: lazy(() => import('./files').then((m) => ({ default: m.ImagePage }))),
  },
  {
    path: 'preview-video',
    name: 'SdPreviewVideo',
    group: 'Tệp và tài liệu',
    icon: IconBook,
    description: 'Phát video từ địa chỉ hoặc từ tệp trên máy.',
    example: lazy(() => import('./files').then((m) => ({ default: m.VideoPage }))),
  },
  {
    path: 'audit-diff',
    name: 'SdAuditDiff',
    group: 'Tệp và tài liệu',
    icon: IconBook,
    description: 'So sánh hai phiên bản của một hồ sơ, theo từng trường.',
    example: lazy(() => import('./files').then((m) => ({ default: m.AuditPage }))),
  },
  {
    path: 'editor',
    name: 'SdEditor',
    group: 'Văn bản, ảnh và in ấn',
    icon: IconPenLine,
    description: 'Soạn văn bản có định dạng, bảng và ảnh. Giá trị là HTML an toàn.',
    example: lazy(() => import('./writing').then((m) => ({ default: m.EditorPage }))),
  },
  {
    path: 'mini-editor',
    name: 'SdMiniEditor',
    group: 'Văn bản, ảnh và in ấn',
    icon: IconPenLine,
    description: 'Khung soạn ngắn cho bình luận, có nhắc tên sau dấu @.',
    example: lazy(() => import('./writing').then((m) => ({ default: m.MiniEditorPage }))),
  },
  {
    path: 'image-editor',
    name: 'SdImageEditor',
    group: 'Văn bản, ảnh và in ấn',
    icon: IconImage,
    description: 'Cắt, xoay, lật và đổi cỡ một bức ảnh trước khi lưu.',
    example: lazy(() => import('./writing').then((m) => ({ default: m.ImageEditorPage }))),
  },
  {
    path: 'barcode',
    name: 'SdBarcode',
    group: 'Văn bản, ảnh và in ấn',
    icon: IconBarcode,
    description: 'Mã Code 128, EAN-13 và QR đúng kích thước khi in.',
    example: lazy(() => import('./printing').then((m) => ({ default: m.BarcodePage }))),
  },
  {
    path: 'print-sheet',
    name: 'SdPrintSheet',
    group: 'Văn bản, ảnh và in ấn',
    icon: IconPrinter,
    description: 'Xem trước và in phiếu hoặc tem theo khổ giấy, không kèm phần còn lại của trang.',
    example: lazy(() => import('./printing').then((m) => ({ default: m.PrintSheetPage }))),
  },
  {
    path: 'ai-chat',
    name: 'SdAiChat',
    group: 'Trợ lý AI',
    icon: IconBot,
    description: 'Trò chuyện với trợ lý cạnh trang đang làm. Người dùng duyệt từng thay đổi.',
    example: lazy(() => import('./assistant').then((m) => ({ default: m.AiChatPage }))),
  },
  {
    path: 'code-editor',
    name: 'SdCodeEditor',
    group: 'Công cụ dựng',
    icon: IconCode,
    description: 'Xem và sửa một đoạn mã ngắn, có màu theo ngôn ngữ.',
    example: lazy(() => import('./contracts').then((m) => ({ default: m.CodePage }))),
  },
  {
    path: 'api-contract-builder',
    name: 'SdApiContractBuilder',
    group: 'Công cụ dựng',
    icon: IconSlidersVertical,
    description: 'Mô tả một API: đầu vào, request, response và kết quả trả cho màn hình.',
    example: lazy(() => import('./contracts').then((m) => ({ default: m.ContractPage }))),
  },
  {
    path: 'form-builder',
    name: 'SdFormBuilder',
    group: 'Công cụ dựng',
    icon: IconLayoutGrid,
    description: 'Dựng một biểu mẫu bằng cách kéo thả, kết quả là một schema dạng JSON.',
    example: lazy(() => import('./generic').then((m) => ({ default: m.BuilderPage }))),
  },
  {
    path: 'form-render',
    name: 'SdFormRender',
    group: 'Công cụ dựng',
    icon: IconSquarePen,
    description: 'Hiện biểu mẫu từ schema: bước, điều kiện, kiểm tra và nút gửi.',
    example: lazy(() => import('./generic').then((m) => ({ default: m.RenderPage }))),
  },
  {
    path: 'generic',
    name: 'SdGeneric',
    group: 'Công cụ dựng',
    icon: IconLayoutGrid,
    description: 'Danh sách, biểu mẫu, nhập Excel và màn cấu hình của một dữ liệu, dựng từ schema.',
    example: lazy(() => import('./screens').then((m) => ({ default: m.ScreensPage }))),
  },
  {
    path: 'pattern',
    name: 'SdPattern',
    group: 'Màn hình mẫu',
    icon: IconMonitor,
    description: 'Mười một màn hoàn chỉnh trên dữ liệu mẫu, kèm tài liệu và code để chép.',
    example: lazy(() => import('./patterns').then((m) => ({ default: m.PatternPage }))),
  },
  {
    path: 'calendar',
    name: 'SdCalendar',
    group: 'Lịch và bảng việc',
    icon: IconCalendar,
    description: 'Lịch theo tháng, tuần, ngày và danh sách. Tạo và dời lịch bằng chuột hoặc bàn phím.',
    example: lazy(() => import('./planning').then((m) => ({ default: m.CalendarPage }))),
  },
  {
    path: 'scheduler',
    name: 'SdScheduler',
    group: 'Lịch và bảng việc',
    icon: IconCalendarRange,
    description: 'Lịch của nhiều phòng, xe hoặc người, mỗi dòng một đối tượng.',
    example: lazy(() => import('./planning').then((m) => ({ default: m.SchedulerPage }))),
  },
  {
    path: 'dispatch-board',
    name: 'SdDispatchBoard',
    group: 'Lịch và bảng việc',
    icon: IconTruck,
    description: 'Danh sách việc đang chờ bên cạnh lịch của xe, để xếp từng việc vào chỗ trống.',
    example: lazy(() => import('./planning').then((m) => ({ default: m.DispatchPage }))),
  },
  {
    path: 'kanban',
    name: 'SdKanban',
    group: 'Lịch và bảng việc',
    icon: IconKanban,
    description: 'Thẻ chia cột theo trạng thái. Ứng dụng quyết định từng lần chuyển cột.',
    example: lazy(() => import('./planning').then((m) => ({ default: m.KanbanPage }))),
  },
  {
    path: 'timeline',
    name: 'SdTimeline',
    group: 'Lịch và bảng việc',
    icon: IconHistory,
    description: 'Lịch sử của một bản ghi: bình luận, thay đổi và sự kiện, chia theo ngày.',
    example: lazy(() => import('./places').then((m) => ({ default: m.TimelinePage }))),
  },
  {
    path: 'org-chart',
    name: 'SdOrgChart',
    group: 'Lịch và bảng việc',
    icon: IconNetwork,
    description: 'Sơ đồ tổ chức, có thể thu gọn từng nhánh.',
    example: lazy(() => import('./places').then((m) => ({ default: m.OrgChartPage }))),
  },
  {
    path: 'map-panel',
    name: 'SdMapPanel',
    group: 'Lịch và bảng việc',
    icon: IconMapPin,
    description: 'Danh sách bên cạnh bản đồ do ứng dụng chọn, chọn ở bên này thì bên kia theo.',
    example: lazy(() => import('./places').then((m) => ({ default: m.MapPanelPage }))),
  },
  {
    path: 'permission',
    name: 'SdPermission',
    group: 'Đăng nhập và quyền',
    icon: IconCircleCheck,
    description: 'Chỉ hiện những gì người dùng được phép làm.',
    example: lazy(() => import('./access').then((m) => ({ default: m.PermissionPage }))),
  },
  {
    path: 'auth',
    name: 'SdAuthGuard',
    group: 'Đăng nhập và quyền',
    icon: IconCircleCheck,
    description: 'Biết ai đang đăng nhập, chặn trang và đăng xuất.',
    example: lazy(() => import('./access').then((m) => ({ default: m.AuthPage }))),
  },
  {
    path: 'keycloak',
    name: 'Keycloak',
    group: 'Đăng nhập và quyền',
    icon: IconCircleCheck,
    description: 'Đăng nhập bằng Keycloak và gửi token đến API.',
    example: lazy(() => import('./access').then((m) => ({ default: m.KeycloakPage }))),
  },
  {
    path: 'services',
    name: 'API và lưu trữ',
    group: 'Dịch vụ',
    icon: IconSlidersVertical,
    description: 'Thử tải dữ liệu, xử lý lỗi và hủy một yêu cầu trong phạm vi riêng.',
    example: lazy(() => import('./services')),
  },
  {
    path: 'notify',
    name: 'SdNotifyService',
    group: 'Dịch vụ',
    icon: IconSlidersVertical,
    description: 'Báo kết quả ở góc màn hình mà không ngắt việc đang làm.',
    example: lazy(() => import('./feedback').then((m) => ({ default: m.NotifyDemo }))),
  },
  {
    path: 'confirm',
    name: 'SdConfirmService',
    group: 'Dịch vụ',
    icon: IconSlidersVertical,
    description: 'Hỏi người dùng rồi chờ câu trả lời, có thể kèm một ô nhập.',
    example: lazy(() => import('./feedback').then((m) => ({ default: m.ConfirmDemo }))),
  },
  {
    path: 'unsaved-changes',
    name: 'SdUnsavedChangesService',
    group: 'Dịch vụ',
    icon: IconSlidersVertical,
    description: 'Hỏi trước khi người dùng rời đi mà chưa lưu.',
    example: lazy(() => import('./feedback').then((m) => ({ default: m.UnsavedChangesDemo }))),
  },
  {
    path: 'viewport',
    name: 'SdViewportService',
    group: 'Dịch vụ',
    icon: IconSlidersVertical,
    description: 'Biết kích thước cửa sổ để chọn cách hiển thị phù hợp.',
    example: lazy(() => import('./feedback').then((m) => ({ default: m.ViewportDemo }))),
  },
  {
    path: 'icon',
    name: 'SdIcon',
    group: 'Tiện ích',
    icon: IconLayoutGrid,
    description: 'Một biểu tượng theo tên, từ Lucide hoặc phông Material.',
    example: lazy(() => import('./access').then((m) => ({ default: m.IconPage }))),
  },
  {
    path: 'tooltip',
    name: 'SdTooltip',
    group: 'Tiện ích',
    icon: IconLightbulb,
    description: 'Giải thích thêm về một nút hoặc một giá trị khi đưa chuột hoặc phím Tab tới.',
    example: lazy(() => import('./directives').then((m) => ({ default: m.TooltipDemo }))),
  },
  {
    path: 'hover-copy',
    name: 'SdHoverCopy',
    group: 'Tiện ích',
    icon: IconLightbulb,
    description: 'Sao chép một giá trị bằng nút nhỏ ở cuối dòng.',
    example: lazy(() => import('./directives').then((m) => ({ default: m.HoverCopyDemo }))),
  },
  {
    path: 'href',
    name: 'SdHref',
    group: 'Tiện ích',
    icon: IconLightbulb,
    description: 'Liên kết cho địa chỉ lấy từ dữ liệu, trong hoặc ngoài ứng dụng.',
    example: lazy(() => import('./directives').then((m) => ({ default: m.HrefDemo }))),
  },
  {
    path: 'scroll',
    name: 'SdScroll',
    group: 'Tiện ích',
    icon: IconLightbulb,
    description: 'Vùng cuộn gọn gàng với chuột và vuốt được trên màn hình cảm ứng.',
    example: lazy(() => import('./directives').then((m) => ({ default: m.ScrollDemo }))),
  },
  {
    path: 'device',
    name: 'SdDesktop và SdMobile',
    group: 'Tiện ích',
    icon: IconLightbulb,
    description: 'Chọn nội dung theo loại thiết bị.',
    example: lazy(() => import('./directives').then((m) => ({ default: m.DeviceDemo }))),
  },
  {
    path: 'formats',
    name: 'Định dạng',
    group: 'Tiện ích',
    icon: IconLightbulb,
    description: 'Hiện ngày, giờ và số theo cấu hình của ứng dụng.',
    example: lazy(() => import('./helpers').then((m) => ({ default: m.FormatDemo }))),
  },
  {
    path: 'connection',
    name: 'Lỗi kết nối',
    group: 'Tiện ích',
    icon: IconLightbulb,
    description: 'Báo cho người dùng khi mất mạng, máy chủ bảo trì hoặc phiên đã hết.',
    example: lazy(() => import('./helpers').then((m) => ({ default: m.ConnectionDemo }))),
  },
  {
    path: 'global-error',
    name: 'SdGlobalErrorHandler',
    group: 'Tiện ích',
    icon: IconLightbulb,
    description: 'Xử lý những lỗi mà chưa nơi nào xử lý.',
    example: lazy(() => import('./helpers').then((m) => ({ default: m.ErrorHandlerDemo }))),
  },
  {
    path: 'excel',
    name: 'SdExcelService',
    group: 'Tiện ích',
    icon: IconLightbulb,
    description: 'Tạo tệp mẫu, xuất dữ liệu và đọc tệp Excel ngay trong trình duyệt.',
    example: lazy(() => import('./excel')),
  },
  {
    path: 'autoid-inspector',
    name: 'SdAutoidInspector',
    group: 'Tiện ích',
    icon: IconSearch,
    description: 'Tìm data-autoid bị trùng hoặc thiếu, và xuất màn hình để viết test.',
    example: lazy(() => import('./inspector').then((m) => ({ default: m.InspectorPage }))),
  },
  {
    path: 'utilities',
    name: 'Hàm tiện ích',
    group: 'Tiện ích',
    icon: IconLightbulb,
    description: 'Tìm chữ không dấu, kiểm tra địa chỉ, lọc HTML và đọc màu của giao diện.',
    example: lazy(() => import('./helpers').then((m) => ({ default: m.UtilitiesDemo }))),
  },
  {
    path: 'booking',
    name: 'Lịch đào tạo',
    group: 'Ứng dụng mẫu',
    icon: IconSquarePen,
    description:
      'Tạo lịch một buổi hoặc nhiều buổi, chọn giảng viên và xem dữ liệu của biểu mẫu. Ví dụ dùng dữ liệu cục bộ.',
    example: lazy(() => import('./booking')),
  },
  {
    path: 'customers',
    name: 'Khách hàng',
    group: 'Ứng dụng mẫu',
    icon: IconSquarePen,
    description: 'Tra cứu khách hàng và cập nhật hồ sơ trong hộp thoại.',
    example: lazy(() => import('./records').then((m) => ({ default: m.Customers }))),
  },
  {
    path: 'products',
    name: 'Sản phẩm',
    group: 'Ứng dụng mẫu',
    icon: IconLayoutGrid,
    description: 'Quản lý danh mục, đơn giá và trạng thái kinh doanh trong bảng bên.',
    example: lazy(() => import('./records').then((m) => ({ default: m.Products }))),
  },
  {
    path: 'angular',
    name: 'Từ Angular sang React',
    group: 'Đối chiếu',
    icon: IconGitBranch,
    description: 'Chuyển một điều khiển sang React và giữ nguyên thứ tự sự kiện.',
    example: Migration,
  },
  {
    path: 'parity',
    name: 'Tương thích API',
    group: 'Đối chiếu',
    icon: IconCircleCheck,
    description: 'Tra cứu trạng thái triển khai theo từng export của Core Angular.',
    example: Parity,
  },
];
const locales = ['vi', 'en', 'ja', 'ko', 'zh'] as const;
const themes = ['light', 'dark'] as const;

/** `#select/api` is the part "API" of the page of SdSelect. Without an address the guide opens. */
function readHash() {
  const [path = '', ...section] = location.hash.slice(1).split('?')[0]!.split('/');
  return { path: path || 'start', section: section.join('/') };
}
const readTheme = () =>
  remembered('theme', themes) ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

function Missing() {
  return (
    <p>
      Không có trang nào ở địa chỉ này. Tìm trong danh mục, hoặc đi từ trang <a href="#start">Bắt đầu</a>.
    </p>
  );
}
const missing: Page = {
  path: '',
  name: 'Không tìm thấy trang',
  group: 'Tài liệu',
  icon: IconSearch,
  description: 'Địa chỉ có thể đã đổi hoặc gõ thiếu.',
  example: Missing,
};

/** The key belongs to the text that has the focus. An editor is not an input. */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLElement && target.isContentEditable);

function Showcase() {
  const [address, navigate] = useState(readHash);
  const [dark, toggle] = useState(() => readTheme() === 'dark');
  const [language, choose] = useState(() => remembered('language', locales) ?? 'vi');
  const core = {
    language,
    theme: dark ? 'dark' : 'light',
    format: { number: language === 'vi' ? '1.234.567,89' : '1,234,567.89' },
  } as const;
  const [query, search] = useState(''),
    [menu, open] = useState(false);
  const filter = useRef<HTMLInputElement>(null);
  const page = pages.find((p) => p.path === address.path) ?? missing;
  usePlace(page.path, address.section);
  useEffect(() => {
    let last = readHash().path;
    const handler = () => {
      const next = readHash();
      // The filters that a table keeps in the address belong to its own page.
      if (next.path !== last && location.search)
        history.replaceState(history.state, '', location.pathname + location.hash);
      last = next.path;
      navigate(next);
      search('');
      open(false);
    };
    const keys = (e: KeyboardEvent) => {
      // A sample on the page can have the same shortcut.
      if (e.defaultPrevented) return;
      if (e.key === 'Escape') {
        search('');
        open(false);
        filter.current?.blur();
      }
      if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key === 'k')) && !isTyping(e.target)) {
        e.preventDefault();
        if (innerWidth <= 820) open(true);
        requestAnimationFrame(() => filter.current?.focus());
      }
    };
    window.addEventListener('hashchange', handler);
    window.addEventListener('keydown', keys);
    return () => {
      window.removeEventListener('hashchange', handler);
      window.removeEventListener('keydown', keys);
    };
  }, []);
  useEffect(() => {
    document.title = page.name + ' · SDCoreJS React';
  }, [page]);
  const results = find(pages, query);
  return (
    <div className={'shell' + (dark ? ' night' : '')}>
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('content')?.focus();
        }}
      >
        Đến nội dung
      </a>
      <header>
        <div className="bar">
          <button
            aria-label="Danh mục"
            className="menu icon"
            aria-expanded={menu}
            onClick={() => open(!menu)}
          >
            {menu ? <IconX /> : <IconMenu />}
          </button>
          <div className="identity">
            <a className="brand" href="#start">
              <img src={import.meta.env.BASE_URL + 'sdcorejs.png'} width="44" height="44" alt="" />
              SDCoreJS <span>React</span>
            </a>
            <span className="version">v{meta.version}</span>
          </div>
          <div className="tools">
            <label className="locale" title="Đổi ngôn ngữ của các ví dụ. Tài liệu chỉ có tiếng Việt.">
              <IconGlobe />
              <span className="locale-name">Ví dụ:</span>
              <select
                aria-label="Ngôn ngữ ví dụ"
                value={language}
                onChange={(e) => {
                  const next = locales.find((l) => l === e.target.value) ?? 'vi';
                  choose(next);
                  remember('language', next);
                }}
              >
                {locales.map((l, i) => (
                  <option value={l} key={l}>
                    {['Tiếng Việt', 'English', '日本語', '한국어', '中文'][i]}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="icon"
              aria-label={dark ? 'Chế độ sáng' : 'Chế độ tối'}
              onClick={() => {
                toggle(!dark);
                remember('theme', dark ? 'light' : 'dark');
              }}
            >
              {dark ? <IconSun /> : <IconMoon />}
            </button>
            <a className="icon" href={repo} title="GitHub" aria-label="GitHub">
              <GithubOutlined />
            </a>
          </div>
        </div>
      </header>
      <div className="layout">
        {menu && <button aria-label="Đóng danh mục" className="scrim" onClick={() => open(false)} />}
        <aside className={menu ? 'open' : ''}>
          <label className="search">
            <IconSearch />
            <input
              ref={filter}
              type="search"
              placeholder="Tìm kiếm..."
              aria-label="Tìm kiếm tài liệu"
              value={query}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && results[0]) {
                  location.hash = results[0].path;
                  search('');
                  open(false);
                }
              }}
            />
            <kbd>/</kbd>
          </label>
          <nav aria-label="Thư viện">
            {results.map((p, i) => (
              <div key={p.path}>
                {p.group !== results[i - 1]?.group && <div className="section-title">{p.group}</div>}
                <a
                  href={'#' + p.path}
                  aria-current={p.path === page.path ? 'page' : undefined}
                  onClick={() => {
                    open(false);
                    search('');
                  }}
                >
                  <p.icon />
                  {p.name}
                  {p.path === page.path && <IconChevronRight />}
                </a>
              </div>
            ))}
            {!results.length && <p>Không có kết quả.</p>}
          </nav>
        </aside>
        <main id="content" tabIndex={-1} key={page.path}>
          <div className="crumb">
            <span>{page.group}</span>
            <IconChevronRight />
            {page.name}
            <a href={sourceOf(guides[page.path]?.[0]?.replace(/\/[^/]+$/, ''))}>
              <IconCode />
              Xem trên GitHub
            </a>
          </div>
          <h1>{page.name}</h1>
          <p className="lead">{page.description}</p>
          <Setup page={page.path} />
          <Contents page={page.path} section={address.section} />
          <SdCoreProvider configuration={core}>
            <div lang="vi" className="docs">
              <Suspense fallback={<p role="status">Đang tải…</p>}>
                <page.example />
              </Suspense>
            </div>
          </SdCoreProvider>
          <footer>
            <a href="#start">SDCoreJS React</a>
            <a href="#parity">
              Đối chiếu API <IconArrowRight />
            </a>
          </footer>
        </main>
      </div>
    </div>
  );
}
/** Samples without the documentation around them: `#office`, `#workshop` and `#samples/pattern`. */
const windows = {
  office: lazy(() => import('./layout')),
  workshop: lazy(() => import('./screens')),
  samples: lazy(() => import('./patterns')),
};
const titles = { office: 'Ứng dụng mẫu', workshop: 'Màn mẫu', samples: 'Pattern' };
const windowOf = () =>
  /^#(office|workshop|samples)\b/.exec(location.hash)?.[1] as keyof typeof windows | undefined;
function Window() {
  const [name, show] = useState(windowOf);
  useEffect(() => {
    const follow = () => show(windowOf());
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  const Sample = name && windows[name];
  useEffect(() => {
    if (name) document.title = titles[name] + ' · SDCoreJS React';
  }, [name]);
  if (!Sample) return <Showcase />;
  return (
    <Suspense
      fallback={
        <p role="status" className="window-loading">
          Đang tải…
        </p>
      }
    >
      <Sample />
    </Suspense>
  );
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Window />
  </StrictMode>,
);
