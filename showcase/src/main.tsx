import { lazy, Suspense, StrictMode, useEffect, useState, useRef, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { SdCoreProvider } from '@sdcorejs/react';
import meta from 'virtual:sd-api';
import {
  AppstoreOutlined,
  ArrowRightOutlined,
  BookOutlined,
  CheckCircleOutlined,
  CodeOutlined,
  GlobalOutlined,
  ControlOutlined,
  BranchesOutlined,
  BulbOutlined,
  FormOutlined,
  GithubOutlined,
  MenuOutlined,
  MoonOutlined,
  RightOutlined,
  SearchOutlined,
  SunOutlined,
  CloseOutlined,
} from '@ant-design/icons';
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
    icon: BookOutlined,
    description: 'Cài đặt và dùng SDCoreJS trong ứng dụng React.',
    example: Start,
  },
  {
    path: 'configuration',
    name: 'Cấu hình',
    group: 'Hướng dẫn',
    icon: ControlOutlined,
    description: 'Thiết lập cấu hình cho từng phần của ứng dụng.',
    example: Configuration,
  },
  {
    path: 'theme',
    name: 'Giao diện',
    group: 'Hướng dẫn',
    icon: BulbOutlined,
    description: 'Chuyển giữa chế độ sáng và tối hoặc tùy chỉnh bảng màu.',
    example: Theme,
  },
  {
    path: 'i18n',
    name: 'Ngôn ngữ',
    group: 'Hướng dẫn',
    icon: GlobalOutlined,
    description: 'Dùng khóa dịch có kiểm tra kiểu trong năm ngôn ngữ.',
    example: Locales,
  },
  {
    path: 'button',
    name: 'SdButton',
    group: 'Thành phần',
    icon: AppstoreOutlined,
    description:
      'Kích hoạt một hành động bằng chuột hoặc bàn phím. Tùy chỉnh kiểu dáng, màu sắc và trạng thái tải.',
    example: ButtonDemo,
  },
  ...displayPages,
  {
    path: 'view',
    name: 'SdView',
    group: 'Thành phần',
    icon: AppstoreOutlined,
    description: 'Hiển thị một giá trị chỉ đọc kèm nhãn, liên kết hoặc nội dung riêng.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.ViewDemo }))),
  },
  {
    path: 'section',
    name: 'SdSection',
    group: 'Thành phần',
    icon: AppstoreOutlined,
    description: 'Gom thông tin liên quan vào một khối có tiêu đề, thao tác và phần thu gọn.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.SectionDemo }))),
  },
  {
    path: 'breadcrumb',
    name: 'SdBreadcrumb',
    group: 'Thành phần',
    icon: AppstoreOutlined,
    description: 'Cho biết vị trí của trang và đường quay về các cấp trên.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.BreadcrumbDemo }))),
  },
  {
    path: 'tab',
    name: 'SdTabGroup',
    group: 'Thành phần',
    icon: AppstoreOutlined,
    description: 'Chuyển giữa các nội dung cùng cấp mà không rời trang.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.TabDemo }))),
  },
  {
    path: 'stepper',
    name: 'SdStepper',
    group: 'Thành phần',
    icon: AppstoreOutlined,
    description: 'Dẫn người dùng qua từng bước của một quy trình.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.StepperDemo }))),
  },
  {
    path: 'splitter',
    name: 'SdSplitter',
    group: 'Thành phần',
    icon: AppstoreOutlined,
    description: 'Chia màn hình thành các vùng có thể kéo rộng, thu hẹp hoặc ẩn đi.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.SplitterDemo }))),
  },
  {
    path: 'anchor',
    name: 'SdAnchor',
    group: 'Thành phần',
    icon: AppstoreOutlined,
    description: 'Đi nhanh tới từng mục của một nội dung dài.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.AnchorDemo }))),
  },
  {
    path: 'quick-action',
    name: 'SdQuickAction',
    group: 'Thành phần',
    icon: AppstoreOutlined,
    description: 'Đưa ra thao tác cho những dòng vừa chọn.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.QuickActionDemo }))),
  },
  {
    path: 'job-progress',
    name: 'SdJobProgress',
    group: 'Thành phần',
    icon: AppstoreOutlined,
    description: 'Theo dõi một công việc chạy lâu trên máy chủ.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.JobProgressDemo }))),
  },
  {
    path: 'window',
    name: 'SdWindow',
    group: 'Thành phần',
    icon: AppstoreOutlined,
    description: 'Mở chi tiết bên cạnh trang mà vẫn thao tác được với trang.',
    example: lazy(() => import('./structure').then((m) => ({ default: m.WindowDemo }))),
  },
  {
    path: 'modal',
    name: 'SdModal',
    group: 'Thành phần',
    icon: AppstoreOutlined,
    description: 'Mở hộp thoại và kiểm tra điều kiện trước khi đóng.',
    example: lazy(() => import('./overlays').then((m) => ({ default: m.ModalDemo }))),
  },
  {
    path: 'side-drawer',
    name: 'SdSideDrawer',
    group: 'Thành phần',
    icon: AppstoreOutlined,
    description: 'Hiển thị bảng bên mà vẫn giữ nguyên nội dung trang bên dưới.',
    example: lazy(() => import('./overlays').then((m) => ({ default: m.DrawerDemo }))),
  },
  {
    path: 'operator',
    name: 'SdOperator',
    group: 'Thành phần',
    icon: ControlOutlined,
    description: 'Chọn điều kiện lọc độc lập hoặc ở đầu trường nhập liệu.',
    example: lazy(() => import('./operator')),
  },
  {
    path: 'table',
    name: 'SdTable',
    group: 'Dữ liệu',
    icon: AppstoreOutlined,
    description: 'Lọc khách hàng, sắp xếp theo tên và chọn bản ghi trên nhiều trang.',
    example: lazy(() => import('./data').then((mod) => ({ default: mod.TableDemo }))),
  },
  {
    path: 'tree',
    name: 'SdTree',
    group: 'Dữ liệu',
    icon: BranchesOutlined,
    description: 'Mở từng nhánh và chọn các địa điểm trong cấu trúc phân cấp.',
    example: lazy(() => import('./data').then((mod) => ({ default: mod.TreeDemo }))),
  },
  {
    path: 'input',
    name: 'SdInput',
    group: 'Biểu mẫu',
    icon: FormOutlined,
    description: 'Nhập văn bản, kiểm tra dữ liệu và theo dõi sự kiện khi thay đổi giá trị.',
    example: InputDemo,
  },
  {
    path: 'inline-text',
    name: 'SdInlineText',
    group: 'Biểu mẫu',
    icon: FormOutlined,
    description: 'Sửa trực tiếp trong dòng và theo dõi sự kiện bàn phím.',
    example: InlineTextDemo,
  },
  {
    path: 'label',
    name: 'SdLabel',
    group: 'Biểu mẫu',
    icon: FormOutlined,
    description: 'Liên kết nhãn với ô nhập và cung cấp trợ giúp bằng bàn phím.',
    example: LabelDemo,
  },
  ...choices,
  ...editors,
  {
    path: 'services',
    name: 'API và lưu trữ',
    group: 'Dịch vụ',
    icon: ControlOutlined,
    description: 'Thử tải dữ liệu, xử lý lỗi và hủy một yêu cầu trong phạm vi riêng.',
    example: lazy(() => import('./services')),
  },
  {
    path: 'notify',
    name: 'SdNotifyService',
    group: 'Dịch vụ',
    icon: ControlOutlined,
    description: 'Báo kết quả ở góc màn hình mà không ngắt việc đang làm.',
    example: lazy(() => import('./feedback').then((m) => ({ default: m.NotifyDemo }))),
  },
  {
    path: 'confirm',
    name: 'SdConfirmService',
    group: 'Dịch vụ',
    icon: ControlOutlined,
    description: 'Hỏi người dùng rồi chờ câu trả lời, có thể kèm một ô nhập.',
    example: lazy(() => import('./feedback').then((m) => ({ default: m.ConfirmDemo }))),
  },
  {
    path: 'unsaved-changes',
    name: 'SdUnsavedChangesService',
    group: 'Dịch vụ',
    icon: ControlOutlined,
    description: 'Hỏi trước khi người dùng rời đi mà chưa lưu.',
    example: lazy(() => import('./feedback').then((m) => ({ default: m.UnsavedChangesDemo }))),
  },
  {
    path: 'viewport',
    name: 'SdViewportService',
    group: 'Dịch vụ',
    icon: ControlOutlined,
    description: 'Biết kích thước cửa sổ để chọn cách hiển thị phù hợp.',
    example: lazy(() => import('./feedback').then((m) => ({ default: m.ViewportDemo }))),
  },
  {
    path: 'tooltip',
    name: 'SdTooltip',
    group: 'Tiện ích',
    icon: BulbOutlined,
    description: 'Giải thích thêm về một nút hoặc một giá trị khi đưa chuột hoặc phím Tab tới.',
    example: lazy(() => import('./directives').then((m) => ({ default: m.TooltipDemo }))),
  },
  {
    path: 'hover-copy',
    name: 'SdHoverCopy',
    group: 'Tiện ích',
    icon: BulbOutlined,
    description: 'Sao chép một giá trị bằng nút nhỏ ở cuối dòng.',
    example: lazy(() => import('./directives').then((m) => ({ default: m.HoverCopyDemo }))),
  },
  {
    path: 'href',
    name: 'SdHref',
    group: 'Tiện ích',
    icon: BulbOutlined,
    description: 'Liên kết cho địa chỉ lấy từ dữ liệu, trong hoặc ngoài ứng dụng.',
    example: lazy(() => import('./directives').then((m) => ({ default: m.HrefDemo }))),
  },
  {
    path: 'scroll',
    name: 'SdScroll',
    group: 'Tiện ích',
    icon: BulbOutlined,
    description: 'Vùng cuộn gọn gàng với chuột và vuốt được trên màn hình cảm ứng.',
    example: lazy(() => import('./directives').then((m) => ({ default: m.ScrollDemo }))),
  },
  {
    path: 'device',
    name: 'SdDesktop và SdMobile',
    group: 'Tiện ích',
    icon: BulbOutlined,
    description: 'Chọn nội dung theo loại thiết bị.',
    example: lazy(() => import('./directives').then((m) => ({ default: m.DeviceDemo }))),
  },
  {
    path: 'formats',
    name: 'Định dạng',
    group: 'Tiện ích',
    icon: BulbOutlined,
    description: 'Hiện ngày, giờ và số theo cấu hình của ứng dụng.',
    example: lazy(() => import('./helpers').then((m) => ({ default: m.FormatDemo }))),
  },
  {
    path: 'connection',
    name: 'Lỗi kết nối',
    group: 'Tiện ích',
    icon: BulbOutlined,
    description: 'Báo cho người dùng khi mất mạng, máy chủ bảo trì hoặc phiên đã hết.',
    example: lazy(() => import('./helpers').then((m) => ({ default: m.ConnectionDemo }))),
  },
  {
    path: 'global-error',
    name: 'SdGlobalErrorHandler',
    group: 'Tiện ích',
    icon: BulbOutlined,
    description: 'Xử lý những lỗi mà chưa nơi nào xử lý.',
    example: lazy(() => import('./helpers').then((m) => ({ default: m.ErrorHandlerDemo }))),
  },
  {
    path: 'excel',
    name: 'SdExcelService',
    group: 'Tiện ích',
    icon: BulbOutlined,
    description: 'Tạo tệp mẫu, xuất dữ liệu và đọc tệp Excel ngay trong trình duyệt.',
    example: lazy(() => import('./excel')),
  },
  {
    path: 'utilities',
    name: 'Hàm tiện ích',
    group: 'Tiện ích',
    icon: BulbOutlined,
    description: 'Tìm chữ không dấu, kiểm tra địa chỉ, lọc HTML và đọc màu của giao diện.',
    example: lazy(() => import('./helpers').then((m) => ({ default: m.UtilitiesDemo }))),
  },
  {
    path: 'booking',
    name: 'Lịch đào tạo',
    group: 'Ứng dụng mẫu',
    icon: FormOutlined,
    description:
      'Tạo lịch một buổi hoặc nhiều buổi, chọn giảng viên và xem dữ liệu của biểu mẫu. Ví dụ dùng dữ liệu cục bộ.',
    example: lazy(() => import('./booking')),
  },
  {
    path: 'customers',
    name: 'Khách hàng',
    group: 'Ứng dụng mẫu',
    icon: FormOutlined,
    description: 'Tra cứu khách hàng và cập nhật hồ sơ trong hộp thoại.',
    example: lazy(() => import('./records').then((m) => ({ default: m.Customers }))),
  },
  {
    path: 'products',
    name: 'Sản phẩm',
    group: 'Ứng dụng mẫu',
    icon: AppstoreOutlined,
    description: 'Quản lý danh mục, đơn giá và trạng thái kinh doanh trong bảng bên.',
    example: lazy(() => import('./records').then((m) => ({ default: m.Products }))),
  },
  {
    path: 'angular',
    name: 'Từ Angular sang React',
    group: 'Đối chiếu',
    icon: BranchesOutlined,
    description: 'Chuyển một điều khiển sang React và giữ nguyên thứ tự sự kiện.',
    example: Migration,
  },
  {
    path: 'parity',
    name: 'Tương thích API',
    group: 'Đối chiếu',
    icon: CheckCircleOutlined,
    description: 'Tra cứu trạng thái triển khai theo từng export của Core Angular.',
    example: Parity,
  },
];
const locales = ['vi', 'en', 'ja', 'ko', 'zh'] as const;
const repo = 'https://github.com/sdcorejs/sdcorejs-reactjs/tree/codex/core-react-roadmap';

function Showcase() {
  const [hash, navigate] = useState(location.hash);
  const [dark, toggle] = useState(false);
  const [language, choose] = useState<(typeof locales)[number]>('vi');
  const [query, search] = useState(''),
    [menu, open] = useState(false);
  const filter = useRef<HTMLInputElement>(null);
  const page = pages.find((p) => '#' + p.path === hash) ?? pages.find((p) => p.path === 'button')!;
  useEffect(() => {
    const handler = () => {
      navigate(location.hash);
      search('');
      open(false);
      window.scrollTo(0, 0);
    };
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        search('');
        open(false);
        filter.current?.blur();
      }
      if (
        (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key === 'k')) &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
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
  const results = pages.filter((p) =>
    (p.name + ' ' + p.group + ' ' + p.path).toLowerCase().includes(query.toLowerCase().trim()),
  );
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
            {menu ? <CloseOutlined /> : <MenuOutlined />}
          </button>
          <div className="identity">
            <a className="brand" href="#start">
              <img src={import.meta.env.BASE_URL + 'sdcorejs.png'} width="44" height="44" alt="" />
              SDCoreJS <span>React</span>
            </a>
            <span className="version">v{meta.version}</span>
          </div>
          <div className="tools">
            <label className="locale">
              <GlobalOutlined />
              <select
                aria-label="Ngôn ngữ ví dụ"
                value={language}
                onChange={(e) => choose(locales.find((l) => l === e.target.value) ?? 'vi')}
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
              onClick={() => toggle(!dark)}
            >
              {dark ? <SunOutlined /> : <MoonOutlined />}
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
            <SearchOutlined />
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
                  {p.path === page.path && <RightOutlined />}
                </a>
              </div>
            ))}
            {!results.length && <p>Không có kết quả.</p>}
          </nav>
        </aside>
        <main id="content" tabIndex={-1} key={page.path}>
          <div className="crumb">
            <span>{page.group}</span>
            <RightOutlined />
            {page.name}
            <a href={repo + '/projects/sdcorejs-react'}>
              <CodeOutlined />
              Xem trên GitHub
            </a>
          </div>
          <h1>{page.name}</h1>
          <p className="lead">{page.description}</p>
          <SdCoreProvider configuration={{ language, theme: dark ? 'dark' : 'light' }}>
            <div lang="vi" className="docs">
              <Suspense fallback={<p role="status">Đang tải…</p>}>
                <page.example />
              </Suspense>
            </div>
          </SdCoreProvider>
          <footer>
            <a href="#start">SDCoreJS React</a>
            <a href="#parity">
              Đối chiếu API <ArrowRightOutlined />
            </a>
          </footer>
        </main>
      </div>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Showcase />
  </StrictMode>,
);
