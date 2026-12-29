import { useMemo, useState } from 'react';
import { Rocket, Trash2 } from 'lucide-react';
import {
  SdAuthGuard,
  SdAuthProvider,
  SdButton,
  SdDataState,
  SdIcon,
  SdIconProvider,
  SdInform,
  SdPermission,
  SdPermissionGuard,
  SdPermissionProvider,
  SdServicesProvider,
  SD_DATA_TYPE_ICON,
  SD_DATA_TYPE_LABEL_KEY,
  sdDataTypeIcon,
  useSdAuth,
  useSdI18n,
  useSdNotify,
  type ISdAuthConfiguration,
  type ISdIconConfiguration,
  type SdAuthInfo,
  type SdDataTypeIconKey,
} from '@sdcorejs/react';
import { Choice, Playground, Reference, Snippet, Toggle } from './ui';

const names = ['calendar-days', 'delete', 'visibility', 'settings', 'rocket', 'thung-rac'];
const shapes = ['square', 'circle', 'none'] as const;
const icons: ISdIconConfiguration = { lucideIcons: { rocket: Rocket, 'thung-rac': Trash2 } };

function DataTypes() {
  const { t } = useSdI18n();
  return (
    <ul className="icon-list">
      {(Object.keys(SD_DATA_TYPE_ICON) as SdDataTypeIconKey[]).map((type) => (
        <li key={type}>
          <SdIcon name={sdDataTypeIcon(type)} color="primary" />
          {t(SD_DATA_TYPE_LABEL_KEY[type])}
        </li>
      ))}
    </ul>
  );
}
function IconDemo() {
  const [size, setSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [shape, setShape] = useState<(typeof shapes)[number]>('square');
  const configuration = useMemo(() => ({ ...icons, defaultShape: shape }), [shape]);
  return (
    <Playground
      code={`const icons: ISdIconConfiguration = {
  lucideIcons: { rocket: Rocket, 'thung-rac': Trash2 },
  defaultShape: '${shape}',
};

<SdIconProvider configuration={icons}>
  <SdIcon name="calendar-days" size="${size}" />
  <SdIcon name="delete" size="${size}" />
  <SdIcon name="rocket" size="${size}" color="primary" />
</SdIconProvider>`}
      onReset={() => {
        setSize('md');
        setShape('square');
      }}
      controls={
        <>
          <Choice label="Kích thước" values={['sm', 'md', 'lg'] as const} value={size} set={setSize} />
          <Choice label="Nền của biểu tượng" values={shapes} value={shape} set={setShape} />
        </>
      }
    >
      <SdIconProvider configuration={configuration}>
        <div className="demo-stack">
          <ul className="icon-list">
            {names.map((name) => (
              <li key={name}>
                <SdIcon name={name} size={size} />
                <code>{name}</code>
              </li>
            ))}
          </ul>
          <SdDataState state="empty" title="Chưa có đơn hàng" />
        </div>
      </SdIconProvider>
    </Playground>
  );
}
export function IconPage() {
  return (
    <>
      <IconDemo />
      <Reference name="SdIcon" path="modules/icon">
        <h2>Tên biểu tượng</h2>
        <p>
          Dùng tên của Lucide hoặc tên của Material. Thư viện chỉ mang theo những biểu tượng nó cần. Biểu
          tượng khác thì đăng ký một lần với <code>SdIconProvider</code>, sau đó mọi thành phần đều dùng được,
          như <code>prefixIcon</code> của nút.
        </p>
        <h2>Loại dữ liệu</h2>
        <DataTypes />
      </Reference>
    </>
  );
}

const roles = {
  'Nhân viên kho': ['ORDER_VIEW', 'ORDER_UPDATE'],
  'Quản lý': ['ORDER_VIEW', 'ORDER_UPDATE', 'ORDER_DELETE', 'REPORT_VIEW'],
  Khách: [],
};
type Role = keyof typeof roles;
const roleNames = Object.keys(roles) as Role[];

function PermissionDemo() {
  const notify = useSdNotify();
  const [role, setRole] = useState<Role>('Nhân viên kho');
  const configuration = useMemo(
    () => ({
      loadPermissions: () => new Promise<string[]>((resolve) => setTimeout(() => resolve(roles[role]), 400)),
      onForbidden: () => notify.warning('Bạn không có quyền xem báo cáo'),
    }),
    [role, notify],
  );
  const [report, open] = useState(false);
  return (
    <Playground
      code={`<SdPermissionProvider configuration={{ loadPermissions, onForbidden }}>
  <SdPermissionGuard loading="Đang tải quyền…">
    <SdPermission permission="ORDER_UPDATE">
      <SdButton title="Sửa đơn" />
    </SdPermission>
    <SdPermission permission="ORDER_DELETE" fallback="Chỉ quản lý được xóa đơn.">
      <SdButton title="Xóa đơn" color="error" />
    </SdPermission>
  </SdPermissionGuard>
</SdPermissionProvider>`}
      feedback={roles[role].join(', ') || 'Không có quyền nào'}
      onReset={() => {
        setRole('Nhân viên kho');
        open(false);
      }}
      controls={
        <>
          <Choice label="Người dùng" values={roleNames} value={role} set={setRole} />
          <Toggle label="Mở trang báo cáo" value={report} set={open} />
        </>
      }
    >
      <SdPermissionProvider configuration={configuration}>
        <SdPermissionGuard loading={<p role="status">Đang tải quyền…</p>}>
          <div className="demo-stack">
            <div className="demo-row">
              <SdPermission permission={['ORDER_UPDATE', 'ORDER_ADMIN']} fallback="Chỉ xem được đơn hàng.">
                <SdButton title="Sửa đơn" prefixIcon="edit" />
              </SdPermission>
              <SdPermission permission="ORDER_DELETE">
                <SdButton title="Xóa đơn" color="error" prefixIcon="delete" />
              </SdPermission>
            </div>
            {report && (
              <SdPermissionGuard
                permission="REPORT_VIEW"
                fallback={<SdInform color="warning" title="Trang báo cáo chỉ dành cho quản lý." />}
              >
                <SdInform color="success" title="Báo cáo tháng 12: 1.284 đơn." />
              </SdPermissionGuard>
            )}
          </div>
        </SdPermissionGuard>
      </SdPermissionProvider>
    </Playground>
  );
}
export function PermissionPage() {
  return (
    <SdServicesProvider>
      <PermissionDemo />
      <Reference name="SdPermission" path="modules/permission" parts={['SdPermissionGuard']}>
        <p className="note">
          Phần này chỉ quyết định trang hiện gì. Máy chủ vẫn phải tự kiểm tra từng yêu cầu.
        </p>
      </Reference>
    </SdServicesProvider>
  );
}

/** Stands in for the session of an application. */
function createSession() {
  const listeners = new Set<(user: SdAuthInfo | undefined) => void>();
  let user: SdAuthInfo | undefined;
  const change = (next: SdAuthInfo | undefined) => {
    user = next;
    listeners.forEach((listener) => listener(user));
  };
  return {
    signin: () => change({ id: '7', username: 'cuc.le', lastName: 'Lê', firstName: 'Thu Cúc' }),
    configuration: {
      action: { signout: () => change(undefined) },
      guard: {
        auth: () => !!user,
        authInfo: () => ({
          subscribe: ({ next }: { next: (user: SdAuthInfo | undefined) => void }) => {
            listeners.add(next);
            next(user);
            return { unsubscribe: () => void listeners.delete(next) };
          },
        }),
      },
    } as ISdAuthConfiguration,
  };
}
function Account({ signin }: { signin: () => void }) {
  const { authInfo, signout } = useSdAuth();
  return (
    <SdAuthGuard
      url={authInfo?.id ?? '/'}
      loading={<p role="status">Đang kiểm tra…</p>}
      fallback={
        <SdButton title="Đăng nhập" type="fill" color="primary" prefixIcon="login" onClick={signin} />
      }
    >
      <div className="demo-row">
        <span>
          Xin chào {authInfo?.lastName} {authInfo?.firstName}
        </span>
        <SdButton title="Đăng xuất" prefixIcon="logout" onClick={() => void signout()} />
      </div>
    </SdAuthGuard>
  );
}
function AuthDemo() {
  const [session, restart] = useState(createSession);
  return (
    <Playground
      code={`const auth: ISdAuthConfiguration = {
  action: { signout: () => session.end() },
  guard: { auth: () => session.isActive(), authInfo: () => session.user$ },
};

<SdAuthProvider configuration={auth}>
  <SdAuthGuard fallback={<SignIn />}>
    <App />
  </SdAuthGuard>
</SdAuthProvider>`}
      onReset={() => restart(createSession)}
      controls={<p>Phiên làm việc ở đây là giả lập, không gọi máy chủ.</p>}
    >
      <SdAuthProvider configuration={session.configuration}>
        <Account signin={session.signin} />
      </SdAuthProvider>
    </Playground>
  );
}
export function AuthPage() {
  return (
    <>
      <AuthDemo />
      <Reference name="SdAuthGuard" path="modules/auth">
        <h2>Đọc người dùng</h2>
        <p>
          <code>useSdAuth()</code> cho <code>authInfo</code>, <code>signout</code> và{' '}
          <code>changePassword</code>. SDCoreJS không tự đăng nhập, nó gọi các hàm của ứng dụng.
        </p>
      </Reference>
    </>
  );
}

export function KeycloakPage() {
  return (
    <>
      <h2>Cài đặt</h2>
      <Snippet code="npm install keycloak-js@26" />
      <h2>Cấu hình</h2>
      <Snippet
        code={`import { SdKeycloakInterceptor, SdKeycloakProvider, SdKeycloakService } from '@sdcorejs/react/modules/keycloak';

const keycloak = new SdKeycloakService();
const services = { interceptors: [() => new SdKeycloakInterceptor(keycloak)] };
const realm = {
  url: 'https://sso.example.com',
  realm: 'shop',
  clientId: 'portal',
  secureRoutes: ['/api/v1'],
};

<SdKeycloakProvider service={keycloak} configuration={realm} loading={<Splash />}>
  <SdServicesProvider configuration={services}>
    <App />
  </SdServicesProvider>
</SdKeycloakProvider>`}
      />
      <p>
        Ứng dụng hiện ra khi Keycloak đã trả lời. <code>useSdKeycloak()</code> cho <code>authenticated</code>,{' '}
        <code>login</code> và <code>logout</code>.
      </p>
      <h2>Hai trang cần chép</h2>
      <p>
        Chép <code>silent-renew.html</code> và <code>auth-keycloak-error.html</code> từ{' '}
        <code>@sdcorejs/react/dist/modules/keycloak/htmls</code> vào thư mục <code>public</code>. Thêm địa chỉ
        của trang đầu vào danh sách địa chỉ chuyển hướng của client trong Keycloak.
      </p>
      <h2>Yêu cầu nào mang token</h2>
      <p>
        Chỉ những địa chỉ trong <code>secureRoutes</code>. <code>/api/v1</code> gồm <code>/api/v1/users</code>{' '}
        của cùng trang, không gồm <code>/api/v1beta</code> và không gồm trang khác. Không khai báo thì không
        yêu cầu nào mang token.
      </p>
      <p className="note">Trang này không có ví dụ chạy được, vì cần một máy chủ Keycloak.</p>
    </>
  );
}
