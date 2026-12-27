// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/modules), MIT.
import { useEffect, type ReactNode } from 'react';
import { SdButton } from '../../../../components/button/index.js';
import { useSdTab } from '../../../../components/tab-router/index.js';
import {
  GlyphChartLine,
  GlyphDatabase,
  GlyphLayoutDashboard,
  GlyphNetwork,
  GlyphShieldCheck,
  GlyphUsers,
  GlyphWorkflow,
} from '../../../../components/icon/src/lucide.js';
import { useSdI18n } from '../../../../core/index.js';
import { useCreateHref, useNavigation } from '../../../../core/navigation.js';
import { useBrowser } from '../../../../core/use-browser.js';
import type { I18nKey } from '../../../../i18n/index.js';
import { useLayoutService, useSdLayout } from '../layout.provider.js';
import { SdPage } from '../page/page.component.js';
import { ForbiddenPicture, NotFoundPicture } from './pictures.js';

/** The greeting with the name of the user, and the day. A server knows neither the time zone nor the day of the user. */
function useGreeting(zone = false) {
  const { t, locale } = useSdI18n();
  const browser = useBrowser();
  const { fullName, email, username } = useSdLayout().userInfo ?? {};
  const title = t('core.module.layout.greeting.hello', { name: fullName ?? email ?? username ?? '' });
  if (!browser) return { title, description: undefined };
  const now = new Date();
  const weekday = t(('core.module.layout.weekday.' + now.getDay()) as I18nKey);
  const date = now.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const day = t('core.module.layout.today-info.format', { weekday, date });
  const hours = -now.getTimezoneOffset() / 60;
  return { title, description: zone ? `${day} (GMT${hours < 0 ? '' : '+'}${hours})` : day };
}

/** Go to an address of the application, with the router or without. */
function useGo() {
  const { navigate } = useNavigation();
  const createHref = useCreateHref();
  return (url: string, replace = false) => {
    if (navigate) navigate(url, { replace });
    else if (replace) window.location.replace(createHref(url));
    else window.location.assign(createHref(url));
  };
}

function Message(props: {
  picture: ReactNode;
  title: string;
  message: string;
  action: string;
  back?: boolean;
}) {
  const { homeUrl } = useLayoutService();
  const go = useGo();
  const { picture, title, message, action, back } = props;
  return (
    <SdPage {...useGreeting()}>
      <div className="sd-layout-message">
        {picture}
        <div role="heading" aria-level={2} className="sd-layout-message__title">
          {title}
        </div>
        <div className="sd-layout-message__text">{message}</div>
        <SdButton
          type="fill"
          color="primary"
          title={action}
          prefixIcon={back ? 'arrow-left' : undefined}
          onClick={() => go(homeUrl)}
        />
      </div>
    </SdPage>
  );
}

/** Page for someone without the permission. Its button leads to `homeUrl`. Use it outside `SdPermissionGuard`. */
export function SdForbiddenPage() {
  const { t } = useSdI18n();
  useSdTab({ name: t('core.module.layout.forbidden.tab-name'), icon: 'ban', color: 'error' });
  return (
    <Message
      picture={<ForbiddenPicture />}
      title={t('core.module.layout.forbidden.title')}
      message={t('core.module.layout.forbidden.message')}
      action={t('core.module.layout.forbidden.back-home')}
    />
  );
}

/** Page for an address that leads nowhere. Its button leads to `homeUrl`. */
export function SdNotFoundPage() {
  const { t } = useSdI18n();
  useSdTab({ name: t('core.module.layout.not-found.tab-name'), icon: 'search-x', color: 'warning' });
  return (
    <Message
      back
      picture={<NotFoundPicture />}
      title={t('core.module.layout.not-found.title')}
      message={t('core.module.layout.not-found.message')}
      action={t('core.module.layout.not-found.back')}
    />
  );
}

const features = [
  { name: 'data', icon: <GlyphDatabase /> },
  { name: 'reports', icon: <GlyphChartLine /> },
  { name: 'users', icon: <GlyphUsers /> },
  { name: 'workflow', icon: <GlyphWorkflow /> },
  { name: 'audit', icon: <GlyphShieldCheck /> },
  { name: 'integration', icon: <GlyphNetwork /> },
] as const;

/** A first page for an application without one. With a `homeUrl` in the configuration it goes there at once. */
export function SdHomePage() {
  const { t } = useSdI18n();
  const { configuration } = useLayoutService();
  const { url } = useNavigation();
  const go = useGo();
  const greeting = useGreeting(true);
  useSdTab({ name: t('core.module.layout.home.tab-name'), icon: 'house', color: 'primary' });
  const target = configuration.homeUrl?.trim();
  const away = !!target && target !== url.split(/[?#]/, 1)[0];
  useEffect(() => {
    if (away) go(target, true);
    // Only a new address counts, not a new function.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [away, target]);
  if (away) return null;
  return (
    <SdPage {...greeting}>
      <div className="sd-layout-home-page">
        <div className="sd-layout-home-page__grid">
          <div className="sd-layout-home-page__hero" aria-hidden="true">
            <span className="sd-layout-home-page__core">
              <GlyphLayoutDashboard />
            </span>
          </div>
          {features.map(({ name, icon }) => (
            <div key={name} className="sd-layout-home-page__card" data-area={name}>
              <span className="sd-layout-home-page__icon">{icon}</span>
              <span>{t(('core.module.layout.home.feature.' + name) as I18nKey)}</span>
            </div>
          ))}
        </div>
      </div>
    </SdPage>
  );
}
