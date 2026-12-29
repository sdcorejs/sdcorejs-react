export const repo = 'https://github.com/sdcorejs/sdcorejs-react';
const root = 'projects/sdcorejs-react';
/** A file or folder of the library on GitHub. */
export const sourceOf = (path = '', base = root) =>
  `${repo}/tree/main/${[base, path].filter(Boolean).join('/')}`;
export const guideAt = (path: string) => `${repo}/blob/main/${root}/${path}`;

const forms = [
  'inline-text',
  'label',
  'checkbox',
  'switch',
  'radio',
  'segmented',
  'search-field',
  'chip-calendar',
  'chip',
  'date',
  'date-range',
  'datetime',
  'time',
  'time-range',
  'tree-select',
  'entity-picker',
  'select',
  'autocomplete',
  'input-number',
  'input-color',
  'textarea',
];
const components = [
  'button',
  'avatar',
  'badge',
  'card',
  'data-state',
  'highlight',
  'inform',
  'view',
  'section',
  'breadcrumb',
  'tab',
  'tab-router',
  'stepper',
  'splitter',
  'anchor',
  'quick-action',
  'job-progress',
  'window',
  'side-drawer',
  'operator',
  'table',
  'query-bar',
  'query-builder',
  'view-tabs',
  'tree',
  'upload-file',
  'import-excel',
  'file-explorer',
  'audit-diff',
  'mini-editor',
  'image-editor',
  'barcode',
  'print-sheet',
  'ai-chat',
  'code-editor',
  'api-contract-builder',
  'calendar',
  'scheduler',
  'dispatch-board',
  'kanban',
  'timeline',
  'org-chart',
  'map-panel',
  'autoid-inspector',
];
/** The code of the complete examples, in the folder of this site. */
export const exampleSources: Readonly<Record<string, string>> = {
  booking: 'showcase/src/booking.tsx',
  customers: 'showcase/src/records.tsx',
  products: 'showcase/src/records.tsx',
};
const own = (folder: string, names: readonly string[]) =>
  Object.fromEntries(names.map((name) => [name, [`${folder}/${name}/sd-${name}.md`]]));

/** The guides behind each page, the main one first. */
export const guides: Readonly<Record<string, readonly string[]>> = {
  ...own('forms', forms),
  ...own('components', components),
  configuration: ['core/README.md'],
  forms: ['forms/models/sd-form-control.md'],
  theme: ['utilities/theme/sd-theme-tokens.md'],
  input: ['forms/input/sd-input.md', 'forms/models/sd-form-control.md'],
  'avatar-group': ['components/avatar/sd-avatar.md'],
  'badge-picker': ['components/badge/sd-badge-picker.md'],
  'card-group': ['components/card/sd-card.md'],
  modal: ['components/modal/sd-modal.md', 'components/modal-resizable/sd-modal-resizable.md'],
  editor: ['components/editor/sd-editor.md', 'components/editor-engine/sd-editor-engine.md'],
  'preview-pdf': ['components/preview/sd-preview.md'],
  'preview-image': ['components/preview/sd-preview.md'],
  'preview-video': ['components/preview/sd-preview.md'],
  'form-builder': ['components/form-generic/sd-form-generic.md'],
  'form-render': ['components/form-generic/sd-form-generic.md'],
  layout: ['modules/layout/sd-layout.md'],
  page: ['modules/layout/sd-page.md'],
  'page-list': ['modules/layout/sd-page-list.md'],
  generic: ['modules/generic/sd-generic.md'],
  pattern: ['modules/pattern/sd-pattern.md', 'modules/pattern/README.md'],
  permission: ['modules/permission/sd-permission.md'],
  auth: ['modules/auth/sd-auth.md'],
  keycloak: ['modules/keycloak/sd-keycloak.md'],
  icon: ['modules/icon/sd-icon.md'],
  services: [
    'services/README.md',
    'services/api/sd-api.md',
    'services/cache/sd-cache.md',
    'services/storage/sd-storage.md',
    'services/persistence/sd-persistence.md',
    'services/loading/sd-loading.md',
    'services/task/sd-task.md',
  ],
  notify: ['services/notify/sd-notify.md'],
  confirm: ['services/confirm/sd-confirm.md'],
  'unsaved-changes': ['services/unsaved-changes/sd-unsaved-changes.md'],
  viewport: ['services/viewport/sd-viewport.md'],
  tooltip: ['directives/sd-directives.md'],
  'hover-copy': ['directives/sd-directives.md'],
  href: ['directives/sd-directives.md'],
  scroll: ['directives/sd-directives.md'],
  device: ['directives/sd-directives.md'],
  formats: ['pipes/sd-pipes.md', 'services/date-time/sd-date-time.md'],
  connection: ['interceptors/sd-interceptors.md'],
  'global-error': ['handlers/sd-global-error-handler.md'],
  excel: ['services/excel/sd-excel.md'],
  utilities: [
    'utilities/extensions/sd-extensions.md',
    'utilities/theme/sd-theme-tokens.md',
    'utilities/read-state/sd-read-state.md',
    'utilities/data-state/README.md',
  ],
};

export interface Extra {
  packages: readonly string[];
  /** The components that load them, their pages, and what they do with them. */
  users: Readonly<Record<string, { page: string; needs: string }>>;
}
export const extras: readonly Extra[] = [
  {
    packages: [
      '@tiptap/core',
      '@tiptap/pm',
      '@tiptap/starter-kit',
      '@tiptap/extension-image',
      '@tiptap/extension-table',
      '@tiptap/extension-subscript',
      '@tiptap/extension-superscript',
      '@tiptap/extension-text-style',
      '@tiptap/extension-text-align',
      '@tiptap/extensions',
      '@tiptap/markdown',
      '@tiptap/suggestion',
    ],
    users: {
      SdEditor: {
        page: 'editor',
        needs: 'SdEditor chạy trên Tiptap. Khi thiếu các gói này, ô soạn thảo không mở được.',
      },
      SdMiniEditor: {
        page: 'mini-editor',
        needs: 'SdMiniEditor chạy trên Tiptap. Khi thiếu các gói này, ô soạn thảo không mở được.',
      },
    },
  },
  {
    packages: ['pdfjs-dist'],
    users: {
      SdPreviewPdf: {
        page: 'preview-pdf',
        needs: 'SdPreviewPdf đọc tệp bằng PDF.js. Khi thiếu gói này, tệp không mở được.',
      },
      SdFileExplorer: { page: 'file-explorer', needs: 'Chỉ cần khi người dùng xem trước tệp PDF.' },
      SdPatternRoutes: { page: 'pattern', needs: 'Để xem tệp PDF của khách hàng.' },
    },
  },
  {
    packages: ['prismjs'],
    users: {
      SdCodeEditor: {
        page: 'code-editor',
        needs: 'Để tô màu mã. Khi thiếu gói này, mã vẫn sửa được nhưng không có màu.',
      },
      SdApiContractBuilder: { page: 'api-contract-builder', needs: 'Để tô màu phần mã JSON và TypeScript.' },
      SdFormBuilder: { page: 'form-builder', needs: 'Để tô màu phần mã JSON.' },
      SdFormRender: { page: 'form-render', needs: 'Chỉ cần khi biểu mẫu có trường JSON, để tô màu mã.' },
    },
  },
  {
    packages: ['exceljs'],
    users: {
      SdExcelService: { page: 'excel', needs: 'Để đọc và tạo tệp Excel.' },
      SdImportExcel: {
        page: 'import-excel',
        needs: 'Để đọc tệp và tạo tệp mẫu. Khi thiếu gói này, không nhập được dữ liệu.',
      },
      SdTable: { page: 'table', needs: 'Chỉ cần khi bảng xuất tệp Excel. Xuất CSV không cần gói này.' },
      SdGenericRoutes: { page: 'generic', needs: 'Chỉ cần khi nhập hoặc xuất tệp Excel.' },
      SdPatternRoutes: { page: 'pattern', needs: 'Để xuất danh sách đơn hàng ra Excel.' },
    },
  },
  {
    packages: ['keycloak-js'],
    users: { SdKeycloakService: { page: 'keycloak', needs: 'Để đăng nhập bằng Keycloak.' } },
  },
];
/** `exceljs` has a maintained copy under another name. See `sd-excel.md`. */
const instead: Readonly<Record<string, string>> = { exceljs: 'exceljs@npm:exceljs-lts@4.5.6' };
/** The command for some optional packages, in the main version that the library accepts. */
export const install = (packages: readonly string[], versions: Readonly<Record<string, string>>) =>
  'npm install ' +
  packages.map((name) => instead[name] ?? `${name}@${/\d+/.exec(versions[name] ?? '')?.[0]}`).join(' ');

/** The pages with a component that throws outside `SdServicesProvider`. */
export const needServices: Readonly<Record<string, string>> = {
  layout: 'SdLayout cần',
  'form-builder': 'SdFormBuilder cần',
  'dispatch-board': 'SdDispatchBoard cần',
  'job-progress': 'Theo dõi công việc bằng taskId cần',
  generic: 'Các màn hình này cần',
  pattern: 'Các màn hình này cần',
};
