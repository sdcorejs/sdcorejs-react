// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/page-list), MIT.
import {
  Component,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { SD_CARD_LAYOUT } from '../../../../components/card/src/card-group.component.js';
import { SD_TABLE_LAYOUT } from '../../../../components/table/src/table-fill.js';
import { useMedia } from '../../../../core/media.js';
import { fieldFlag, type FieldFlag } from '../../../../forms/models/src/field-flag.js';
import { ValueChannel } from '../../../../services/subscription.js';
import { SdPage, type SdPageProps } from '../page/page.component.js';

/**
 * How the page of a record opens. `page` takes the place of the list, `drawer` stays over it. With `none` the list draws
 * no child: put it in the content yourself, for example in a split view.
 */
export type SdPageListDetail = 'page' | 'drawer' | 'none';

/** State of the list for what is inside it, such as a score card or the page of a record. */
export interface SdPageListContext {
  /** The window is lower than 720px and `autoCompact` is on. Secondary parts show their small form. */
  readonly compact: boolean;
  /** The page of a record is open. */
  readonly childActive: boolean;
  readonly detail: SdPageListDetail;
}
export const SD_PAGE_LIST = createContext<SdPageListContext | null>(null);
/** The list around a component, or null. */
export const useSdPageList = () => useContext(SD_PAGE_LIST);

export interface SdPageListProps extends Pick<
  SdPageProps,
  | 'title'
  | 'description'
  | 'backLink'
  | 'badges'
  | 'width'
  | 'headerRight'
  | 'subheader'
  | 'footerLeft'
  | 'footerRight'
  | 'className'
  | 'style'
> {
  /** @defaultValue 'page' */
  detail?: SdPageListDetail;
  /** The page of a record, for example `useOutlet()` of React Router. Empty when none is open. */
  child?: ReactNode;
  /** Make secondary parts smaller in a low window. @defaultValue true */
  autoCompact?: FieldFlag;
  children?: ReactNode;
}

const mainMarker = 'data-page-list-main';
/** Mark the part of the list that takes the remaining height. Without it that is the last table in the content. */
export function SdPageListMain({
  className,
  style,
  children,
}: {
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div {...{ [mainMarker]: '' }} className={className} style={style}>
      {children}
    </div>
  );
}
function findMain(content: Element): Element | null {
  const parts = [...content.children];
  const marked = parts.filter((part) => part.hasAttribute(mainMarker));
  if (marked.length > 1) console.warn('[SdPageList] Use one SdPageListMain. The first one takes the height.');
  return marked[0] ?? parts.filter((part) => part.classList.contains('sd-table')).at(-1) ?? null;
}

interface Place {
  readonly element: Element;
  readonly top: number;
  readonly left: number;
}
interface KeeperProps {
  /** The page of a record is open. */
  readonly active: boolean;
  /** The list is not on the screen. */
  readonly hidden: boolean;
  readonly children: ReactNode;
}
/** What to restore when the list comes back. Hiding an element loses its scroll position, so read it before the commit. */
class ListKeeper extends Component<KeeperProps> {
  readonly #host = { current: null as HTMLDivElement | null };
  #places: readonly Place[] = [];
  #opener: HTMLElement | null = null;

  override getSnapshotBeforeUpdate(before: KeeperProps) {
    const list = this.#host.current;
    if (!list || !this.props.active || before.active) return null;
    const { activeElement } = list.ownerDocument;
    this.#opener =
      activeElement instanceof HTMLElement && list.contains(activeElement) ? activeElement : null;
    this.#places = this.props.hidden
      ? [...list.querySelectorAll('*')]
          .filter((element) => element.scrollTop || element.scrollLeft)
          .map((element) => ({ element, top: element.scrollTop, left: element.scrollLeft }))
      : [];
    return null;
  }
  override componentDidUpdate(before: KeeperProps) {
    if (this.props.active || !before.active) return;
    for (const { element, top, left } of this.#places) {
      element.scrollTop = top;
      element.scrollLeft = left;
    }
    this.#places = [];
    if (this.#opener?.isConnected) this.#opener.focus({ preventScroll: true });
    this.#opener = null;
  }
  override render() {
    return (
      <div
        ref={(host) => {
          this.#host.current = host;
        }}
        className="sd-page-list__list"
        style={this.props.hidden ? { display: 'none' } : undefined}
      >
        {this.props.children}
      </div>
    );
  }
}

/** A page with one main table that fills the window, and the page of a record in its place or over it. */
export function SdPageList({
  detail = 'page',
  child,
  className,
  style,
  children,
  ...props
}: SdPageListProps) {
  const { autoCompact, ...page } = props;
  const low = useMedia('(max-height: 719.98px)');
  const compact = low && fieldFlag(autoCompact ?? true);
  const found = detail !== 'none' && child !== undefined && child !== null && typeof child !== 'boolean';
  const hidden = found && detail === 'page';
  const host = useRef<HTMLDivElement>(null);
  const [fill] = useState(() => ({ fillTarget: new ValueChannel<Element | null>(null) }));
  useEffect(() => {
    const content = host.current?.querySelector(
      ':scope > .sd-page-list__list > .sd-page > .sd-page__area > .sd-page__content',
    );
    if (!content) return;
    const { fillTarget } = fill;
    const find = () => {
      const main = findMain(content);
      if (main !== fillTarget.value) fillTarget.next(main);
    };
    find();
    // The application can show the table later, or show another one.
    const observer = new MutationObserver(find);
    observer.observe(content, { childList: true });
    return () => observer.disconnect();
  }, [fill]);
  const context = useMemo(() => ({ compact, childActive: found, detail }), [compact, found, detail]);
  const card = useMemo(() => ({ compact }), [compact]);
  return (
    <div
      ref={host}
      className={'sd-page-list' + (className ? ' ' + className : '')}
      style={style}
      data-detail={found ? detail : undefined}
    >
      <SD_PAGE_LIST.Provider value={context}>
        <SD_CARD_LAYOUT.Provider value={card}>
          <ListKeeper active={found} hidden={hidden}>
            <SD_TABLE_LAYOUT.Provider value={fill}>
              <SdPage {...page}>{children}</SdPage>
            </SD_TABLE_LAYOUT.Provider>
          </ListKeeper>
          {found && <div className="sd-page-list__child">{child}</div>}
        </SD_CARD_LAYOUT.Provider>
      </SD_PAGE_LIST.Provider>
    </div>
  );
}
