import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { useSdI18n } from '../../../core/index.js';
import { declaredChildren } from '../../../core/declared-children.js';
import { useQueryParamState } from '../../../core/query-param.js';
import { useInlineScroll } from '../../../core/inline-scroll.js';
import { revealInline } from '../../../core/reveal.js';
import { fieldFlag } from '../../../forms/models/src/field-flag.js';
import { glyph } from '../../icon/src/glyph.js';
import type { SdTabGroupProps, SdTabProps } from './tab.model.js';
import { ariaName } from '../../../core/aria-name.js';

/** Width of the fade at an end of the list that hides tabs. The next tab stays in sight there. */
const FADE = 32;

/** Declare a tab. SdTabGroup reads its properties and renders its children when selected. */
export function SdTab(props: SdTabProps) {
  void props;
  return null;
}

/** Switch between bodies in one place. Arrow keys move focus, Enter or Space selects. */
export function SdTabGroup({
  ref,
  selectedIndex,
  onSelectedIndexChange,
  variant = 'line',
  color = 'primary',
  headerPosition = 'above',
  headerClass,
  headerStyle,
  bodyClass,
  bodyStyle,
  alignTabs = 'start',
  autoId,
  onTabClosed,
  children,
  ...props
}: SdTabGroupProps) {
  const { t } = useSdI18n();
  const id = useId();
  const tabs = declaredChildren(children, SdTab);
  const [internal, update] = useState(0);
  const requested = selectedIndex ?? internal;
  // A tab before the selected one came or went. The same tab stays selected, at its new place.
  const [shown, remember] = useState<{ requested: number; key: string }>();
  const moved =
    shown?.requested === requested && !fieldFlag(props.exactIndex)
      ? tabs.findIndex((tab) => tab.key === shown.key)
      : -1;
  const index = moved >= 0 ? moved : Math.max(0, Math.min(requested, tabs.length - 1));
  const eager = fieldFlag(props.eager);
  const preserve = fieldFlag(props.preserveContent);
  const list = useRef<HTMLDivElement>(null);
  const closing = useRef(new Set<string>());
  const [focused, focus] = useState<string>();
  const [visited, visit] = useState<readonly string[]>([]);
  const active = tabs[index]?.key;
  if (active !== undefined && (active !== shown?.key || requested !== shown.requested))
    remember({ requested, key: active });
  if (preserve && active !== undefined && !visited.includes(active)) visit([...visited, active]);
  const mounted = (key: string) => eager || key === active || (preserve && visited.includes(key));

  function select(next: number) {
    if (next === index && next === requested) return;
    if (selectedIndex === undefined) update(next);
    onSelectedIndexChange?.(next);
  }
  const clamp = (next: number) => Math.max(0, Math.min(Math.trunc(next) || 0, tabs.length - 1));
  // The selection has moved, or removing the last tabs left it past the end. Tell the owner which tab is shown.
  const corrected = tabs.length > 0 && (requested >= tabs.length || moved >= 0) && index !== requested;
  const correct = useRef(select);
  useEffect(() => {
    correct.current = select;
  });
  useEffect(() => {
    if (corrected) correct.current(index);
  }, [corrected, index]);

  const [initial] = useState(index);
  const sync = fieldFlag(props.syncQueryParams);
  useQueryParamState({
    name: sync && autoId ? 'tab-' + autoId : undefined,
    value: index === initial ? null : String(index),
    ready: tabs.length > 0,
    version: tabs.length,
    apply(value) {
      if (!/^\d+$/.test(value)) return;
      const target = tabs[Number(value)];
      if (!target) return 'later';
      if (!fieldFlag(target.props.disabled)) select(Number(value));
    },
  });
  useEffect(() => {
    if (sync && !autoId)
      console.warn('[SdTabGroup] syncQueryParams needs autoId: the state is not written to the URL.');
  }, [sync, autoId]);
  const reveal = useCallback(() => {
    revealInline(
      list.current,
      list.current?.querySelector('[aria-selected="true"]')?.closest('.sd-tab'),
      FADE,
    );
  }, []);
  useEffect(reveal, [reveal, active]);
  const hidden = useInlineScroll(list, { count: tabs.length, reveal });
  // The owner removes a closed tab, and the browser then drops the focus. Keep it in the list.
  const held = useRef(false);
  useLayoutEffect(() => {
    const root = list.current;
    if (held.current && root && !root.contains(root.ownerDocument.activeElement))
      root.querySelector<HTMLElement>('[role="tab"][tabindex="0"]')?.focus();
  }, [tabs.length]);
  useImperativeHandle(ref, () => ({
    selectedIndex: index,
    selectTab: (next) => select(clamp(next)),
  }));

  async function close(key: string, tab: SdTabProps, position: number) {
    if (fieldFlag(tab.disabled) || closing.current.has(key)) return;
    if (tab.beforeClose) {
      closing.current.add(key);
      try {
        if (!(await tab.beforeClose())) return;
      } catch (error) {
        tab.onCloseError?.(error);
        return;
      } finally {
        closing.current.delete(key);
      }
    }
    tab.onClose?.();
    onTabClosed?.({ index: position, tab });
  }
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, position: number) {
    const { key } = event;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (key === 'Delete') {
      const tab = tabs[position];
      if (tab && fieldFlag(tab.props.closable)) void close(tab.key, tab.props, position);
      return;
    }
    const enabled = tabs.flatMap((tab, i) => (fieldFlag(tab.props.disabled) ? [] : [i]));
    const at = enabled.indexOf(position);
    const forward = getComputedStyle(event.currentTarget).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const backward = forward === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
    const target =
      key === forward
        ? enabled[(at + 1) % enabled.length]
        : key === backward
          ? enabled.at(at - 1)
          : key === 'Home'
            ? enabled[0]
            : key === 'End'
              ? enabled.at(-1)
              : undefined;
    if (target === undefined) return;
    event.preventDefault();
    list.current?.querySelectorAll<HTMLElement>('[role="tab"]')[target]?.focus();
  }

  // Tabs that only choose something shown elsewhere have no panel.
  const filled = ({ children: content }: SdTabProps) => content != null && typeof content !== 'boolean';
  const tabId = (key: string) => id + key + '-tab';
  const panelId = (key: string) => id + key + '-panel';
  const closable = tabs.some((tab) => fieldFlag(tab.props.closable));
  // One tab stop for the row: the focused tab, else the selected one, else the first enabled one.
  const stop =
    [focused, active].find((key) => tabs.some((tab) => tab.key === key && !fieldFlag(tab.props.disabled))) ??
    tabs.find((tab) => !fieldFlag(tab.props.disabled))?.key;
  // A tab list may own tabs only. Close buttons are siblings, so a separate node lists the tabs.
  const owner = { role: 'tablist', 'aria-label': props['aria-label'] };
  const header = (
    <div className={'sd-tab-group__header ' + (headerClass ?? '')} style={headerStyle ?? undefined}>
      {closable && <span {...owner} aria-owns={tabs.map((tab) => tabId(tab.key)).join(' ')} />}
      <div
        ref={list}
        className="sd-tab-group__list"
        data-more-start={hidden.start || undefined}
        data-more-end={hidden.end || undefined}

        {...(closable ? undefined : owner)}
        onFocus={(event) => {
          held.current = true;
          revealInline(list.current, event.target.closest('.sd-tab'), FADE);
        }}
        onBlur={(event) => {
          // A removed element also reports a blur in some browsers. It is out of the document by then.
          if (event.target.isConnected) held.current = false;
        }}
      >
        {tabs.map(({ key, props: tab }, i) => {
          const disabled = fieldFlag(tab.disabled);
          const selected = i === index;
          const button = (
            <button
              type="button"
              role="tab"
              id={tabId(key)}
              className="sd-tab__trigger"
              aria-label={ariaName(tab)}
              aria-selected={selected}
              aria-controls={mounted(key) && filled(tab) ? panelId(key) : undefined}
              aria-keyshortcuts={fieldFlag(tab.closable) ? 'Delete' : undefined}
              disabled={disabled}
              tabIndex={key === stop ? 0 : -1}
              onFocus={() => focus(key)}
              onBlur={() => focus(undefined)}
              onKeyDown={(event) => onKeyDown(event, i)}
              onClick={() => select(i)}
            >
              {tab.icon && (
                <span className="sd-tab__icon" aria-hidden="true">
                  {glyph(tab.icon)}
                </span>
              )}
              <span className="sd-tab__text">{tab.label}</span>
              {tab.badge != null && (
                <span className="sd-tab__badge" data-badge-color={tab.badgeColor ?? undefined}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
          return closable ? (
            <span key={key} className="sd-tab" data-selected={selected} data-disabled={disabled}>
              {button}
              {fieldFlag(tab.closable) && (
                <button
                  type="button"
                  className="sd-tab__close"
                  aria-label={t('core.common.close') + ' ' + tab.label}
                  disabled={disabled}
                  onClick={() => void close(key, tab, i)}
                >
                  {glyph('close')}
                </button>
              )}
            </span>
          ) : (
            <span
              key={key}
              role="presentation"
              className="sd-tab"
              data-selected={selected}
              data-disabled={disabled}
            >
              {button}
            </span>
          );
        })}
      </div>
    </div>
  );
  const body = (
    <div className={'sd-tab-group__body ' + (bodyClass ?? '')} style={bodyStyle ?? undefined}>
      {tabs.map(({ key, props: tab }, i) =>
        mounted(key) && filled(tab) ? (
          <div
            key={key}
            role="tabpanel"
            id={panelId(key)}
            aria-labelledby={tabId(key)}
            hidden={i !== index}
            tabIndex={0}
            className="sd-tab-group__panel"
          >
            {tab.children}
          </div>
        ) : null,
      )}
    </div>
  );
  return (
    <div
      className="sd-tab-group"
      data-variant={variant}
      data-color={color}
      data-align={alignTabs}
      data-stretch={variant === 'line' && fieldFlag(props.stretchTabs, true)}
      data-position={headerPosition}
      data-autoid={autoId}
    >
      {headerPosition === 'above' && header}
      {body}
      {headerPosition === 'below' && header}
    </div>
  );
}
