import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Color } from '@sdcorejs/utils/models';
import { phoneQuery, useMedia } from '../../../core/media.js';
import { useQueryParamState } from '../../../core/query-param.js';
import { fieldFlag, type FieldFlag } from '../../../forms/models/src/field-flag.js';
import { glyph } from '../../icon/src/glyph.js';

export interface SdAnchorProps {
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** CSS width of the contents list. Defaults to 200px. */
  sidebarWidth?: string;
  /** Cut long titles to one line. */
  ellipsis?: FieldFlag;
  /** Let the page scroll on when the end of the content is reached. */
  overScroll?: FieldFlag;
  hideNav?: FieldFlag;
  /** Hide the list below the tablet breakpoint. Defaults to true. */
  hideNavOnMobile?: FieldFlag;
  color?: Color;
  /** Accessible name of the list. */
  'aria-label'?: string;
  /** Keep the current section in the query parameter anchor-<autoId>. Needs autoId. */
  syncQueryParams?: FieldFlag;
  children?: ReactNode;
}
export interface SdAnchorItemProps {
  title: string;
  /** Named icon or custom node in front of the title. */
  icon?: ReactNode;
  /** Stable key for automation and links. Without it a link uses the position. */
  itemKey?: string;
  children?: ReactNode;
}
interface Section {
  readonly element: HTMLElement;
  readonly title: string;
  readonly icon?: ReactNode;
  readonly itemKey?: string;
}
const Register = createContext<((section: Section) => () => void) | null>(null);

/** One section of an SdAnchor. It can sit inside your own components. */
export function SdAnchorItem({ title, icon, itemKey, children }: SdAnchorItemProps) {
  const register = useContext(Register);
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (root.current) return register?.({ element: root.current, title, icon, itemKey });
  }, [register, title, icon, itemKey]);
  return (
    <section ref={root} className="sd-anchor-item" aria-label={title}>
      {children}
    </section>
  );
}

const inOrder = (a: Section, b: Section) =>
  a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;

/** A scrolling area with a list of its sections. The list follows the scroll position and jumps on click. */
export function SdAnchor({
  autoId,
  sidebarWidth = '200px',
  color = 'primary',
  children,
  ...props
}: SdAnchorProps) {
  const phone = useMedia(phoneQuery);
  const hidden = fieldFlag(props.hideNav) || (phone && fieldFlag(props.hideNavOnMobile, true));
  const sync = fieldFlag(props.syncQueryParams);
  const prefix = autoId ? 'components-anchor-' + autoId : undefined;
  const root = useRef<HTMLDivElement>(null);
  const [sections, setSections] = useState<readonly Section[]>([]);
  const [current, setCurrent] = useState<HTMLElement>();
  const [settled, settle] = useState<HTMLElement>();
  // Sections that pass by during a jump do not become current.
  const jumping = useRef<() => void>(undefined);
  const jumped = useRef(false);
  const register = useCallback((section: Section) => {
    setSections((list) => [...list, section].sort(inOrder));
    return () => setSections((list) => list.filter((entry) => entry !== section));
  }, []);
  const active = sections.find((section) => section.element === current) ?? sections[0];

  useEffect(() => {
    if (hidden || typeof IntersectionObserver === 'undefined') return;
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) visible.add(target);
          else visible.delete(target);
        }
        const first = sections.find(({ element }) => visible.has(element));
        if (first && !jumping.current) setCurrent(first.element);
      },
      // A section that ends exactly at the top edge counts as visible without this margin.
      { root: root.current, rootMargin: '-1px 0px 0px' },
    );
    for (const { element } of sections) observer.observe(element);
    return () => observer.disconnect();
  }, [sections, hidden]);
  useEffect(() => () => jumping.current?.(), []);

  function jump({ element }: Section, behavior: ScrollBehavior) {
    const scroller = root.current;
    setCurrent(element);
    if (!scroller) return;
    jumping.current?.();
    const start = scroller.scrollTop;
    const finish = () => {
      scroller.removeEventListener('scrollend', finish);
      scroller.removeEventListener('scroll', wait);
      clearTimeout(idle);
      jumping.current = undefined;
    };
    // Not every browser has `scrollend`, and nothing scrolls when the section is already there.
    let idle: ReturnType<typeof setTimeout> | undefined;
    const wait = () => {
      clearTimeout(idle);
      idle = setTimeout(finish, 200);
    };
    wait();
    scroller.addEventListener('scroll', wait, { passive: true });
    scroller.addEventListener('scrollend', finish);
    jumping.current = finish;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    scroller.scrollTo({
      top: start + element.getBoundingClientRect().top - scroller.getBoundingClientRect().top,
      behavior: calm ? 'instant' : behavior,
    });
  }

  // Scrolling past several sections writes the address once.
  useEffect(() => {
    if (!sync) return;
    const timer = setTimeout(() => settle(active?.element), 300);
    return () => clearTimeout(timer);
  }, [sync, active?.element]);
  const position = sections.findIndex((section) => section.element === settled);
  useQueryParamState({
    name: sync && autoId ? 'anchor-' + autoId : undefined,
    value: position > 0 ? sections[position]?.itemKey || String(position) : null,
    ready: sections.length > 0,
    version: sections,
    apply(value) {
      const target =
        sections.find((section) => section.itemKey === value) ??
        (/^\d+$/.test(value) ? sections[Number(value)] : undefined);
      if (!target) return 'later';
      // A link opens in place. Back and Forward scroll like the list.
      jump(target, jumped.current ? 'smooth' : 'instant');
      jumped.current = true;
      settle(target.element);
    },
  });
  useEffect(() => {
    if (sync && !autoId)
      console.warn('[SdAnchor] syncQueryParams needs autoId: the state is not written to the URL.');
  }, [sync, autoId]);

  return (
    <div
      ref={root}
      className="sd-anchor"
      data-color={color}
      data-over-scroll={fieldFlag(props.overScroll)}
      data-autoid={prefix}
      // Without the list nothing may take the focus, and Safari then cannot scroll with the keyboard.
      tabIndex={hidden ? 0 : undefined}
      role={hidden && props['aria-label'] ? 'group' : undefined}
      aria-label={hidden ? props['aria-label'] : undefined}
    >
      <div className="sd-anchor__content">
        <Register.Provider value={register}>{children}</Register.Provider>
      </div>
      {!hidden && (
        <nav className="sd-anchor__nav" style={{ width: sidebarWidth }} aria-label={props['aria-label']}>
          <ul>
            {sections.map((section, index) => (
              <li key={section.itemKey ?? index}>
                <button
                  type="button"
                  className="sd-anchor__link"
                  data-ellipsis={fieldFlag(props.ellipsis)}
                  data-autoid={prefix && section.itemKey ? `${prefix}-${section.itemKey}` : undefined}
                  aria-current={section === active ? 'location' : undefined}
                  title={fieldFlag(props.ellipsis) ? section.title : undefined}
                  onClick={() => jump(section, 'smooth')}
                >
                  {section.icon && (
                    <span className="sd-anchor__icon" aria-hidden="true">
                      {glyph(section.icon)}
                    </span>
                  )}
                  <span className="sd-anchor__text">{section.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
