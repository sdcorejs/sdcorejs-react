import type { ReactNode } from 'react';
import { GlyphLayoutGrid, GlyphMenu, GlyphX } from '../../../../components/icon/src/lucide.js';
import { useSdI18n } from '../../../../core/index.js';
import { SdHref } from '../../../../directives/index.js';
import { useSidebar } from './sidebar.context.js';

/** The picture of the application, or a plain icon. */
export function Logo({ url, size = 28 }: { url?: string; size?: number }) {
  return url ? (
    <img className="sd-layout-logo" src={url} alt="" width={size} height={size} />
  ) : (
    <GlyphLayoutGrid />
  );
}
/** The picture as a link to the first page of the application. */
export function HomeLink({ url, size }: { url?: string; size?: number }) {
  const { homeUrl, appTitle } = useSidebar();
  return (
    <SdHref url={homeUrl} className="sd-layout-home" aria-label={appTitle}>
      <Logo url={url} size={size} />
    </SdHref>
  );
}

/** A part of the menu with a heading. */
export function MenuSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="sd-layout-section">
      <div role="heading" aria-level={2} className="sd-layout-section__title">
        {title}
      </div>
      {children}
    </div>
  );
}

export interface TopBarProps {
  title: string;
  logoUrl?: string;
  open: boolean;
  onOpen: () => void;
}
/** Bar over the page on a phone. */
export function TopBar({ title, logoUrl, open, onOpen }: TopBarProps) {
  const { t } = useSdI18n();
  return (
    <div className="sd-layout-topbar" role="banner">
      {logoUrl && <Logo url={logoUrl} />}
      <span className="sd-layout-topbar__title">{title}</span>
      <button
        type="button"
        className="sd-layout-button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t('core.module.layout.sidebar.open-menu')}
        onClick={onOpen}
      >
        <GlyphMenu />
      </button>
    </div>
  );
}
export function CloseButton({ onClose }: { onClose: () => void }) {
  const { t } = useSdI18n();
  return (
    <button type="button" className="sd-layout-button" aria-label={t('core.common.close')} onClick={onClose}>
      <GlyphX />
    </button>
  );
}
