// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/shared/user-menu), MIT.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { SubscribableLike } from '@sdcorejs/utils/models';
import { SdAvatar } from '../../../../components/avatar/index.js';
import {
  GlyphBell,
  GlyphChevronDown,
  GlyphChevronUp,
  GlyphLock,
  GlyphLogOut,
  GlyphPencil,
  GlyphSettings,
} from '../../../../components/icon/src/lucide.js';
import { PopupPanel, type PopupPlacement } from '../../../../components/popup/src/popup-panel.js';
import { useSdI18n } from '../../../../core/index.js';
import { SdTooltip } from '../../../../directives/index.js';
import type { I18nKey } from '../../../../i18n/index.js';
import { SdIcon } from '../../../icon/index.js';
import type { SdLayoutAccountAction, SdLayoutNotificationConfiguration } from '../layout.configuration.js';
import { useLayoutService } from '../layout.provider.js';
import { useSidebar } from './sidebar.context.js';

/** The number now. A source without a first value counts as none. */
function useCount(source: SdLayoutNotificationConfiguration['count'] | undefined): number {
  const [last, setLast] = useState<{ source: unknown; count: number }>();
  useEffect(() => {
    if (!source || typeof source === 'number') return;
    // Both forms take a listener. One answers with a function and the other with a subscription.
    const stop = (source as SubscribableLike<number>).subscribe((count) => setLast({ source, count }));
    return () => {
      if (typeof stop === 'function') stop();
      else stop?.unsubscribe();
    };
  }, [source]);
  if (typeof source === 'number') return source;
  return last && last.source === source ? last.count : 0;
}
function badgeOf(count: number): string {
  const whole = Math.floor(count);
  if (!(whole > 0)) return '';
  return whole > 99 ? '99+' : String(whole);
}

interface AccountEntry {
  readonly id: 'update-profile' | 'setting' | 'notification' | 'change-password' | 'logout';
  readonly icon: ReactNode;
  readonly action: SdLayoutAccountAction;
  readonly badge?: string;
}
function useAccount() {
  const { configuration } = useLayoutService();
  const { userInfo } = useSidebar();
  const { updateProfile, setting, notification, changePassword, signout } = configuration;
  const badge = badgeOf(useCount(notification?.count));
  const { fullName, username, email, avatar, role } = userInfo;
  const name = fullName?.trim() || username?.trim() || email?.trim() || '';
  const entries: AccountEntry[] = [];
  if (updateProfile) entries.push({ id: 'update-profile', icon: <GlyphPencil />, action: updateProfile });
  if (setting) entries.push({ id: 'setting', icon: <GlyphSettings />, action: setting });
  if (notification)
    entries.push({ id: 'notification', icon: <GlyphBell />, action: notification.action, badge });
  if (changePassword) entries.push({ id: 'change-password', icon: <GlyphLock />, action: changePassword });
  const exit: AccountEntry = { id: 'logout', icon: <GlyphLogOut />, action: signout };
  return {
    name: name || 'User',
    email: email?.trim() || '',
    picture: avatar?.trim() || name,
    role: role?.text?.trim() ? role : undefined,
    entries,
    exit,
  };
}

function Identity({ account, size = 40 }: { account: ReturnType<typeof useAccount>; size?: number }) {
  const { name, email, picture, role } = account;
  return (
    <>
      <span className="sd-layout-account__avatar" aria-hidden="true">
        <SdAvatar src={picture} name={name} size={size} />
      </span>
      <span className="sd-layout-account__text">
        <span className="sd-layout-account__name">{name}</span>
        {email && email !== name && <span className="sd-layout-account__email">{email}</span>}
        {role && (
          <span className="sd-layout-account__role" style={{ color: role.color }}>
            {role.icon && <SdIcon name={role.icon} size="14px" />}
            <span>{role.text}</span>
          </span>
        )}
      </span>
    </>
  );
}
function EntryButton({ entry, role, onRun }: { entry: AccountEntry; role?: 'menuitem'; onRun?: () => void }) {
  const { t } = useSdI18n();
  const { id, icon, action, badge } = entry;
  return (
    <button
      type="button"
      role={role}
      className="sd-layout-account__action"
      data-action={id}
      onClick={() => {
        onRun?.();
        void action();
      }}
    >
      {icon}
      <span className="sd-layout-account__label">{t(('core.module.layout.user.' + id) as I18nKey)}</span>
      {badge && <span className="sd-layout-account__badge">{badge}</span>}
    </button>
  );
}

const above: PopupPlacement = { gap: 8 };

/** Arrow keys, Home and End move through the entries of an open menu. */
function moveInMenu(event: KeyboardEvent<HTMLElement>) {
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  const at = items.indexOf(event.target as HTMLElement);
  const target = {
    ArrowDown: items[(at + 1) % items.length],
    ArrowUp: items.at(at > 0 ? at - 1 : -1),
    Home: items[0],
    End: items.at(-1),
  }[event.key];
  if (!target) return;
  event.preventDefault();
  target.focus();
}

export interface AccountMenuProps {
  /** Only the picture, for a narrow rail. */
  compact?: boolean;
  onOpenChange?: (open: boolean) => void;
}
/** The user, and what they can do with the account. */
export function AccountMenu({ compact = false, onOpenChange }: AccountMenuProps) {
  const id = useId();
  const account = useAccount();
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const change = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };
  const close = (returnFocus = false) => {
    if (returnFocus) button.current?.focus();
    change(false);
  };
  const { name, email, role } = account;
  const trigger = (
    <button
      ref={button}
      type="button"
      className="sd-layout-account__trigger"
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={open ? id : undefined}
      onClick={() => change(!open)}
    >
      {compact ? (
        <>
          <span className="sd-layout-account__avatar" aria-hidden="true">
            <SdAvatar src={account.picture} name={name} size={32} />
          </span>
          {/* As text and not as a label: a label has to contain the initials of the picture. */}
          <span className="sd-layout-hidden">{name}</span>
        </>
      ) : (
        <>
          <Identity account={{ ...account, role: undefined }} />
          {open ? <GlyphChevronUp /> : <GlyphChevronDown />}
        </>
      )}
    </button>
  );
  return (
    <div className="sd-layout-account" data-compact={compact || undefined}>
      {compact ? (
        <SdTooltip content={open ? undefined : name} position="right">
          {trigger}
        </SdTooltip>
      ) : (
        trigger
      )}
      {open && (
        <PopupPanel
          id={id}
          className="sd-layout-account__menu"
          role="menu"
          label={[name, email, role?.text].filter(Boolean).join(', ')}
          anchor=".sd-layout-account__trigger"
          placement={above}
          close={close}
        >
          <div className="sd-layout-account__items" role="none" onKeyDown={moveInMenu}>
            <div className="sd-layout-account__identity" aria-hidden="true">
              <Identity account={account} />
            </div>
            {[...account.entries, account.exit].map((entry) => (
              <EntryButton key={entry.id} entry={entry} role="menuitem" onRun={() => close(true)} />
            ))}
          </div>
        </PopupPanel>
      )}
    </div>
  );
}

/** Only the picture of the user. */
export function AccountPicture() {
  const { name, picture } = useAccount();
  return (
    <span className="sd-layout-account__avatar" role="img" aria-label={name}>
      <SdAvatar src={picture} name={name} size={32} />
    </span>
  );
}

/** The same without a menu, for the drawer of a phone. */
export function AccountCard() {
  const account = useAccount();
  return (
    <div className="sd-layout-account-card">
      <div className="sd-layout-account-card__row">
        <div className="sd-layout-account__identity">
          <Identity account={account} />
        </div>
        <EntryButton entry={account.exit} />
      </div>
      {account.entries.map((entry) => (
        <EntryButton key={entry.id} entry={entry} />
      ))}
    </div>
  );
}
