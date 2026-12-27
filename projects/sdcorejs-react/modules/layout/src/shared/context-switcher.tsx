// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/shared/context-switcher), MIT.
import { StringUtilities } from '@sdcorejs/utils/fns';
import { useId, useRef, useState, type RefObject } from 'react';
import {
  GlyphCheck,
  GlyphChevronUp,
  GlyphChevronsUpDown,
  GlyphLoading,
  GlyphX,
} from '../../../../components/icon/src/lucide.js';
import { PopupPanel, type PopupPlacement } from '../../../../components/popup/src/popup-panel.js';
import { useSdI18n } from '../../../../core/index.js';
import { SdTooltip } from '../../../../directives/index.js';
import { SdSearchField } from '../../../../forms/search-field/index.js';
import type { SdLayoutContext, SdLayoutContextConfiguration } from '../layout.configuration.js';
import { useContextState, useLayoutService } from '../layout.provider.js';
import { LayoutDrawer } from './layout-drawer.js';
import { useSidebar } from './sidebar.context.js';

/** `header` stands under the title, `rail` is a picture on a narrow sidebar, `sheet` is a row in a drawer. */
export type ContextAppearance = 'header' | 'rail' | 'sheet';
export interface ContextSwitcherProps {
  appearance: ContextAppearance;
  onOpenChange?: (open: boolean) => void;
}

/** What the user works in, such as a store, and the list to change it. Without a configuration there is nothing. */
export function ContextSwitcher(props: ContextSwitcherProps) {
  const { context } = useSidebar();
  return context ? <Switcher {...props} configuration={context} /> : null;
}

const underHeader: PopupPlacement = { frame: '.sd-layout-header', gap: 0, shift: 12 };
const besideRail: PopupPlacement = { side: 'right', frame: '.sd-layout-rail', gap: 8 };

function Switcher({
  appearance,
  onOpenChange,
  configuration,
}: ContextSwitcherProps & { configuration: SdLayoutContextConfiguration }) {
  const { t } = useSdI18n();
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const focused = useRef<HTMLButtonElement>(null);
  const { items, current, changedElsewhere } = useContextState();
  const [open, setOpen] = useState(false);
  // Until the choice is known, the first item is what the application will get.
  const active = items.find((item) => item.id === current?.id) ?? items[0];
  if (!active) return null;
  const change = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };
  const close = (returnFocus = false) => {
    if (returnFocus) button.current?.focus();
    change(false);
  };
  const label = configuration.label?.trim() || t('core.module.layout.context.default-label');
  const title = t('core.module.layout.context.choose-title', { label });
  const rail = appearance === 'rail';
  const sheet = appearance === 'sheet';
  const notice = changedElsewhere && <ChangedElsewhere />;
  const dot = rail && changedElsewhere && <span className="sd-layout-context__dot" aria-hidden="true" />;

  if (items.length === 1)
    return (
      <div className="sd-layout-context" data-look={appearance}>
        {rail ? (
          <SdTooltip content={active.title} position="right">
            <span className="sd-layout-context__only" role="img" aria-label={active.title}>
              <Picture item={active} active />
              {dot}
            </span>
          </SdTooltip>
        ) : (
          <span className="sd-layout-context__only">{active.title}</span>
        )}
        {!rail && notice}
      </div>
    );

  const trigger = (
    <button
      ref={button}
      type="button"
      className="sd-layout-context__trigger"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open && !sheet ? id : undefined}
      aria-label={active.title + ', ' + t('core.module.layout.context.trigger', { label })}
      onClick={() => change(!open)}
    >
      {rail ? (
        <>
          <Picture item={active} active />
          {dot}
        </>
      ) : (
        <>
          <span className="sd-layout-context__title">{active.title}</span>
          {open && !sheet ? <GlyphChevronUp /> : <GlyphChevronsUpDown />}
        </>
      )}
    </button>
  );
  const list = (
    <ContextList {...{ configuration, label, active, focused, large: sheet }} onDone={() => close(true)} />
  );
  return (
    <div className="sd-layout-context" data-look={appearance} data-open={open || undefined}>
      {rail ? (
        <SdTooltip content={open ? undefined : active.title} position="right">
          {trigger}
        </SdTooltip>
      ) : (
        trigger
      )}
      {sheet ? (
        <LayoutDrawer
          side="bottom"
          className="sd-layout-context-sheet"
          label={title}
          open={open}
          onClose={() => change(false)}
          focused={focused}
        >
          <span className="sd-layout-context-sheet__handle" aria-hidden="true" />
          <div className="sd-layout-context-sheet__header">
            <div role="heading" aria-level={2} className="sd-layout-context-sheet__title">
              {title}
            </div>
            <button
              type="button"
              className="sd-layout-button"
              aria-label={t('core.common.close')}
              onClick={() => change(false)}
            >
              <GlyphX />
            </button>
          </div>
          {list}
        </LayoutDrawer>
      ) : (
        open && (
          <PopupPanel
            id={id}
            className="sd-layout-context__panel"
            label={title}
            anchor=".sd-layout-context__trigger"
            placement={rail ? besideRail : underHeader}
            focused={focused}
            close={close}
          >
            {rail && notice}
            {list}
          </PopupPanel>
        )
      )}
      {!rail && notice}
    </div>
  );
}

function ChangedElsewhere() {
  const { t } = useSdI18n();
  const { context } = useLayoutService();
  return (
    <div className="sd-layout-context__notice" role="status">
      <span>{t('core.module.layout.context.changed-elsewhere')}</span>
      <button type="button" onClick={context.reload}>
        {t('core.common.reload')}
      </button>
    </div>
  );
}

const SEARCH_FROM = 8;
interface ContextListProps {
  configuration: SdLayoutContextConfiguration;
  label: string;
  active: SdLayoutContext;
  /** The row or the field that gets the focus. */
  focused: RefObject<HTMLButtonElement | HTMLInputElement | null>;
  large: boolean;
  onDone: () => void;
}
function ContextList({ configuration, label, active, focused, large, onDone }: ContextListProps) {
  const { t } = useSdI18n();
  const { context } = useLayoutService();
  const { items, switchingId, switchFailed } = useContextState();
  const [query, setQuery] = useState('');
  const searchable = configuration.searchable ?? items.length >= SEARCH_FROM;
  const text = searchable ? query.trim() : '';
  const shown = text
    ? items.filter(({ title, subtitle }) =>
        StringUtilities.aliasIncludes(title + ' ' + (subtitle ?? ''), text),
      )
    : items;
  const placeholder = t('core.module.layout.context.search-placeholder', { label });
  return (
    <>
      {searchable && (
        <SdSearchField
          ref={focused as RefObject<HTMLInputElement | null>}
          ariaLabel={placeholder}
          placeholder={placeholder}
          model={query}
          clearable
          onModelChange={setQuery}
          onCleared={() => setQuery('')}
        />
      )}
      {!large && (
        <div className="sd-layout-context__label">
          {label} · {items.length}
        </div>
      )}
      {switchFailed && (
        <div className="sd-layout-context__error" role="alert">
          {t('core.module.layout.context.switch-failed')}
        </div>
      )}
      {!shown.length && (
        <div className="sd-layout-context__empty" role="status">
          {t('core.component.table.no-results')}
        </div>
      )}
      <div className="sd-layout-context__list">
        {shown.map((item) => {
          const own = item.id === active.id;
          const busy = item.id === switchingId;
          const chosen = own && !switchingId;
          const subtitle = busy ? t('core.module.layout.context.switching') : item.subtitle?.trim();
          return (
            <button
              key={item.id}
              ref={own && !searchable ? (focused as RefObject<HTMLButtonElement | null>) : undefined}
              type="button"
              className="sd-layout-context__row"
              data-chosen={chosen || busy || undefined}
              aria-current={own || undefined}
              aria-busy={busy || undefined}
              disabled={!!switchingId && !busy}
              onClick={() => {
                if (own) onDone();
                else context.setCurrentContext(item.id);
              }}
            >
              <Picture item={item} active={chosen || busy} />
              <span className="sd-layout-context__text">
                <span className="sd-layout-context__name">{item.title}</span>
                {subtitle && <span className="sd-layout-context__subtitle">{subtitle}</span>}
              </span>
              {busy ? <GlyphLoading /> : chosen && <GlyphCheck />}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** The picture, or the first letter when there is none or it does not load. */
function Picture({ item, active }: { item: SdLayoutContext; active: boolean }) {
  const [failed, setFailed] = useState<string>();
  const source = item.avatar?.trim();
  return (
    <span className="sd-layout-context__picture" data-active={active || undefined} aria-hidden="true">
      {source && source !== failed ? (
        <img src={source} alt="" onError={() => setFailed(source)} />
      ) : (
        Array.from(item.title.trim())[0]?.toLocaleUpperCase()
      )}
    </span>
  );
}
