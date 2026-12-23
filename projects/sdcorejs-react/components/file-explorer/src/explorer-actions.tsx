// Adapted from SDCoreJS Angular v19 at 085d4788d (components/file-explorer/src/components/actions, menu-trigger), MIT.
import { useSdI18n, type I18nKey } from '../../../i18n/index.js';
import { SdTooltip } from '../../../directives/index.js';
import { SdButton, SdButtonItem, type SdButtonSize } from '../../button/index.js';
import { GlyphEllipsisVertical, GlyphLoading } from '../../icon/src/lucide.js';
import { isBusy, runAction, shownActions } from './file-explorer-actions.js';
import type { SdFileExplorerAction } from './file-explorer.types.js';
import { iconUrl } from './file-explorer.utils.js';
import type { SdFileExplorerIconName } from './file-explorer-icons.js';

/** The texts of the explorer. */
export function useTexts() {
  const { t, locale } = useSdI18n();
  const text = (key: string, values?: Record<string, string | number>) =>
    t(('core.component.file-explorer.' + key) as I18nKey, values);
  return { text, locale };
}

/** Says nothing to a screen reader. The name stands beside it. */
export function FileIcon({ name, size }: { name: SdFileExplorerIconName; size: number }) {
  return (
    <img
      className="sd-file-explorer__file-icon"
      src={iconUrl(name)}
      alt=""
      width={size}
      height={size}
      draggable={false}
      data-icon={name}
    />
  );
}

export function Hidden({ children }: { children: string }) {
  return <span className="sd-file-explorer__hidden">{children}</span>;
}

interface ActionsProps<T> {
  actions: readonly SdFileExplorerAction<T>[];
  context: T;
  /** Named in a warning about an action that cannot be drawn. */
  source: string;
  size: SdButtonSize;
  /** Buttons on the selection say what they do. Those of one item show an icon. */
  prominent?: boolean;
  autoId?: string;
}
/** A button for each action and a menu for each group. They wrap when there is no room. */
export function Actions<T>({ actions, context, source, size, prominent, autoId }: ActionsProps<T>) {
  const { text } = useTexts();
  const shown = shownActions(actions, context, source);
  return (
    <span className="sd-file-explorer__actions" data-busy={isBusy(shown) || undefined}>
      {shown.map((action) => {
        const id = autoId && autoId + '-' + action.key;
        const iconOnly = !prominent && (action.prefixIcon != null || action.suffixIcon != null);
        const look = {
          type: action.type ?? (prominent && !action.children ? 'light' : 'text'),
          color: action.color ?? (prominent ? 'primary' : 'secondary'),
          size,
          title: iconOnly ? undefined : prominent ? action.title : action.label,
          tooltip: iconOnly ? (action.tooltip ?? action.title) : action.tooltip,
          prefixIcon: action.prefixIcon,
          suffixIcon: action.suffixIcon,
          fontSet: action.fontSet,
          disabled: action.disabled,
          loading: action.loading,
          autoId: id,
        } as const;
        if (!action.children)
          return (
            <SdButton key={action.key} {...look} onClick={() => runAction(action.leaf, undefined, context)} />
          );
        const { group } = action;
        return (
          <SdButton key={action.key} {...look}>
            {action.children.map((child) => (
              <SdButtonItem
                key={child.key}
                color={child.color}
                prefixIcon={child.loading ? <GlyphLoading /> : child.prefixIcon}
                suffixIcon={child.suffixIcon}
                fontSet={child.fontSet}
                tooltip={child.title ? child.tooltip : undefined}
                disabled={child.disabled || child.loading}
                autoId={id && id + '-' + child.key}
                onClick={() => runAction(child.leaf, group, context)}
              >
                {child.label}
                {child.loading && <Hidden>{` (${text('action-loading')})`}</Hidden>}
              </SdButtonItem>
            ))}
          </SdButton>
        );
      })}
    </span>
  );
}

interface CommandsButtonProps {
  name: string;
  busy: boolean;
  open: boolean;
  touch: boolean;
  tabIndex?: number;
  autoId?: string;
  onOpen: () => void;
}
/** Opens the commands of one item on a narrow layout. It stays usable while a command runs. */
export function CommandsButton({ name, busy, open, touch, tabIndex, autoId, onOpen }: CommandsButtonProps) {
  const { text } = useTexts();
  const label = text('item-actions', { name }) + (busy ? ` (${text('action-loading')})` : '');
  const button = (
    <button
      type="button"
      className="sd-file-explorer__icon-button sd-file-explorer__more"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={label}
      tabIndex={tabIndex}
      data-autoid={autoId}
      onClick={(event) => {
        // Safari does not focus a button at a press, and the focus comes back to it later.
        event.currentTarget.focus({ preventScroll: true });
        onOpen();
      }}
    >
      {busy ? <GlyphLoading /> : <GlyphEllipsisVertical />}
    </button>
  );
  // A tooltip on a touch screen would only stop the finger that scrolls.
  return touch ? button : <SdTooltip content={label}>{button}</SdTooltip>;
}

/** A press on a button, a checkbox or a link inside of a row belongs to that control. */
export function fromControl(event: { target: EventTarget; currentTarget: Element }): boolean {
  const { target, currentTarget } = event;
  if (!(target instanceof Element) || !currentTarget.contains(target)) return true;
  const control = target.closest('button, a, input, label, [data-explorer-control]');
  return !!control && currentTarget.contains(control);
}
