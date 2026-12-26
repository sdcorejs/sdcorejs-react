// Adapted from SDCoreJS Angular v19 at 085d4788d (components/preview/src/preview-pdf), MIT.
import { useCallback, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useSdI18n } from '../../../../core/index.js';
import { GlyphEllipsisVertical } from '../../../icon/src/lucide.js';
import { PopupPanel } from '../../../popup/src/popup-panel.js';

/** One control. It is a button in the bar or an entry of the menu, depending on the space. */
export interface PdfAction {
  id: string;
  icon: ReactNode;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  pressed?: boolean;
  run: () => void;
}
export function PdfButton({ action, autoId }: { action: PdfAction; autoId?: string }) {
  const { icon, label, shortcut, disabled, pressed, run } = action;
  return (
    <button
      type="button"
      className="sd-preview-pdf__button"
      aria-label={label}
      aria-pressed={pressed}
      title={shortcut ? label + ' (' + shortcut + ')' : label}
      disabled={disabled}
      data-autoid={autoId}
      onClick={run}
    >
      {icon}
    </button>
  );
}

export function PdfMenu({
  actions,
  part,
}: {
  actions: readonly PdfAction[];
  part: (name: string) => string | undefined;
}) {
  const { t } = useSdI18n();
  const id = useId();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useCallback((back?: boolean) => {
    setOpen(false);
    if (back) trigger.current?.focus();
  }, []);
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    // The panel closes itself.
    if (event.key === 'Escape') return;
    // The other keys stay in the menu. The arrows would turn the page as well.
    event.stopPropagation();
    if (event.key === 'Tab') return close();
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[role=menuitem]:not(:disabled)')];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = {
      ArrowDown: items[(at + 1) % items.length],
      ArrowUp: items.at(at < 1 ? -1 : at - 1),
      Home: items[0],
      End: items.at(-1),
    }[event.key];
    if (!next) return;
    event.preventDefault();
    next.focus();
  }
  if (!actions.length) return null;
  const label = t('core.component.preview-pdf.more');
  return (
    <span className="sd-preview-pdf__more">
      <button
        ref={trigger}
        type="button"
        className="sd-preview-pdf__button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={label}
        title={label}
        data-autoid={part('more')}
        onClick={() => setOpen(!open)}
      >
        <GlyphEllipsisVertical />
      </button>
      {open && (
        <PopupPanel
          id={id}
          role="menu"
          className="sd-preview-pdf__menu"
          label={label}
          anchor="button"
          close={close}
          autoId={part('menu')}
        >
          <div role="none" onKeyDown={onKeyDown}>
            {actions.map(({ id, icon, label, shortcut, disabled, run }) => (
              <button
                key={id}
                type="button"
                role="menuitem"
                tabIndex={-1}
                disabled={disabled}
                data-autoid={part(id)}
                onClick={() => {
                  close(true);
                  run();
                }}
              >
                {icon}
                <span>{label}</span>
                {shortcut && <kbd>{shortcut}</kbd>}
              </button>
            ))}
          </div>
        </PopupPanel>
      )}
    </span>
  );
}
