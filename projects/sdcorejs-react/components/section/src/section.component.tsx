import {
  useContext,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react';
import type { Color } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../core/index.js';
import { fieldFlag, type FieldFlag } from '../../../forms/models/src/field-flag.js';
import { glyph, useIconShape } from '../../icon/src/glyph.js';
import { SD_SECTION_REGISTRY } from './section-registry.js';

export type SdSectionDividers = 'all' | 'header' | 'footer' | 'none';
export type SdSectionAppearance = 'elevated' | 'outlined' | 'flush';
/** Level of the title in the outline of the page, or `none` when the title is not part of it. */
export type SdSectionHeadingLevel = 2 | 3 | 4 | 5 | 6 | 'none';

export interface SdSectionRef {
  toggleCollapse(): void;
}
export interface SdSectionProps {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdSectionRef>;
  /** Id of the element. The table of contents of a page links to it. */
  id?: string;
  title?: string | null;
  /**
   * The title is a heading of this level for assistive technology. The look stays the same. A section inside another one
   * needs a deeper level than its parent. @defaultValue 2
   */
  headingLevel?: SdSectionHeadingLevel;
  subTitle?: string | null;
  /** Named icon or custom node in front of the title. */
  icon?: ReactNode;
  iconColor?: Color;
  iconShape?: 'square' | 'circle' | 'none' | null;
  dividers?: SdSectionDividers;
  appearance?: SdSectionAppearance;
  /** The header and its button fold the body. A folded body is not mounted. */
  collapsible?: FieldFlag;
  /** Controlled state. Omit it to let the section keep its own. */
  collapsed?: boolean;
  /** The user folded or unfolded it. */
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Hides a folded body in place of removing it, so its fields keep their drafts and stay in their form. */
  preserveContent?: FieldFlag;
  hideHeader?: FieldFlag;
  /** Replaces the icon, title and subtitle. */
  headerLeft?: ReactNode;
  headerRight?: ReactNode;
  /** Content at the start of the bottom edge. */
  footerLeft?: ReactNode;
  /** Content at the end of the bottom edge, such as the buttons. */
  footerRight?: ReactNode;
  children?: ReactNode;
}

const interactive =
  'a[href], button, input, select, textarea, [role="button"], [role="link"], [contenteditable="true"], [tabindex]';

/** A titled panel with optional folding, commands and footer. */
export function SdSection({
  ref,
  id: elementId,
  title,
  headingLevel = 2,
  subTitle,
  icon,
  iconColor = 'primary',
  iconShape,
  dividers = 'all',
  appearance = 'elevated',
  collapsed: controlled,
  onCollapsedChange,
  headerLeft,
  headerRight,
  footerLeft,
  footerRight,
  children,
  ...props
}: SdSectionProps) {
  const { t } = useSdI18n();
  const id = useId();
  const shape = useIconShape(iconShape);
  const [internal, update] = useState(false);
  const collapsible = fieldFlag(props.collapsible);
  const hideHeader = fieldFlag(props.hideHeader);
  const preserve = fieldFlag(props.preserveContent);
  const collapsed = controlled ?? internal;
  function set(next: boolean) {
    if (next === collapsed) return;
    if (controlled === undefined) update(next);
    onCollapsedChange?.(next);
  }
  // A section that stopped being collapsible can still open, never fold.
  const toggleCollapse = () => set(collapsible && !collapsed);
  useImperativeHandle(ref, () => ({ toggleCollapse }));
  function pressHeader(event: MouseEvent<HTMLDivElement>) {
    const { target, currentTarget } = event;
    // A portal or a command inside the header keeps its own click.
    if (!(target instanceof Element) || !currentTarget.contains(target)) return;
    const command = target.closest(interactive);
    if (command && currentTarget.contains(command)) return;
    toggleCollapse();
  }
  const mark = glyph(icon);
  const element = useRef<HTMLElement>(null);
  const registry = useContext(SD_SECTION_REGISTRY);
  useLayoutEffect(() => {
    if (element.current) return registry?.register({ title }, element.current);
  }, [registry, title]);
  // Only the outermost section is listed.
  const body = registry ? (
    <SD_SECTION_REGISTRY.Provider value={null}>{children}</SD_SECTION_REGISTRY.Provider>
  ) : (
    children
  );
  return (
    <section
      ref={element}
      id={elementId}
      className="sd-section"
      data-appearance={appearance}
      data-dividers={dividers}
      data-collapsed={collapsed}
      aria-labelledby={title && !hideHeader && headerLeft === undefined ? id + '-title' : undefined}
      aria-label={title && (hideHeader || headerLeft !== undefined) ? title : undefined}
    >
      {!hideHeader && (
        <div
          className="sd-section__header"
          data-collapsible={collapsible}
          onClick={collapsible || collapsed ? pressHeader : undefined}
        >
          <div className="sd-section__left">
            {headerLeft ?? (
              <>
                {mark && (
                  <span
                    className="sd-section__icon"
                    data-color={iconColor}
                    data-shape={shape}
                    aria-hidden="true"
                  >
                    {mark}
                  </span>
                )}
                <div className="sd-section__titles">
                  {title && (
                    <div
                      className="sd-section__title"
                      id={id + '-title'}
                      {...(headingLevel !== 'none' && { role: 'heading', 'aria-level': headingLevel })}
                    >
                      {title}
                    </div>
                  )}
                  {subTitle && <div className="sd-section__subtitle">{subTitle}</div>}
                </div>
              </>
            )}
          </div>
          {(headerRight || collapsible) && (
            <div className="sd-section__right">
              {headerRight}
              {collapsible && (
                <button
                  type="button"
                  className="sd-section__toggle"
                  aria-label={t(
                    collapsed ? 'core.component.section.expand' : 'core.component.section.collapse',
                    { title: title || '' },
                  ).trim()}
                  aria-expanded={!collapsed}
                  aria-controls={collapsed && !preserve ? undefined : id + '-body'}
                  onClick={toggleCollapse}
                >
                  {glyph(collapsed ? 'expand_more' : 'expand_less')}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {(!collapsed || hideHeader || preserve) && (
        <div className="sd-section__body" id={id + '-body'} hidden={collapsed && !hideHeader}>
          {body}
        </div>
      )}
      {(footerLeft || footerRight) && (
        <div className="sd-section__footer">
          {footerLeft && <div className="sd-section__left">{footerLeft}</div>}
          {footerRight && <div className="sd-section__right">{footerRight}</div>}
        </div>
      )}
    </section>
  );
}

export interface SdSectionItemProps {
  label?: string;
  /** CSS width of the label column, or auto to give the label the free space. Defaults to 150px. */
  labelWidth?: string | null;
  /** Replaces the label text. */
  itemLeft?: ReactNode;
  children?: ReactNode;
}
/** One label and value row inside a section. */
export function SdSectionItem({ label, labelWidth, itemLeft, children }: SdSectionItemProps) {
  const auto = labelWidth === 'auto';
  return (
    <div className="sd-section-item" data-auto={auto}>
      <div className="sd-section-item__label" style={auto ? undefined : { width: labelWidth || '150px' }}>
        {itemLeft ?? label}
      </div>
      <div className="sd-section-item__content">{children}</div>
    </div>
  );
}
