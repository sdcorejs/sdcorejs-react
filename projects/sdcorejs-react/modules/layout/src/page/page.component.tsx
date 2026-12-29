// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/page), MIT.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { SdBadge } from '../../../../components/badge/index.js';
import type { SdBadgeData } from '../../../../components/badge/index.js';
import { GlyphArrowLeft } from '../../../../components/icon/src/lucide.js';
import { SD_SECTION_REGISTRY } from '../../../../components/section/src/section-registry.js';
import { useSdI18n } from '../../../../core/index.js';
import { SdHref } from '../../../../directives/src/href.js';
import { fieldFlag, type FieldFlag } from '../../../../forms/models/src/field-flag.js';
import { useObserved } from '../../../../services/use-observed.js';
import { PageToc } from './page-toc.js';
import { useScrollStop } from './use-scroll-stop.js';

/** Width of the content: `full` has no limit, `wide` 1200px, `medium` 960px, `narrow` 720px. */
export type SdPageWidth = 'full' | 'wide' | 'medium' | 'narrow';

export interface SdPageProps {
  title?: string;
  /** Second line under the title. */
  description?: string;
  /** Hide the header and the part under it. */
  noHeader?: FieldFlag;
  /** Address of the page to go back to. Shows an arrow before the title. */
  backLink?: string | null;
  /** At most two next to the title: first the status, then an attribute. One without a `title` is left out. */
  badges?: readonly SdBadgeData[] | null;
  /** @defaultValue `full` for SdPage, `wide` for SdPageDetail, `medium` for SdPageForm */
  width?: SdPageWidth | null;
  /** Side of the second column when there is room for it. Below 1200px it is always under the content. */
  asidePosition?: 'end' | 'start' | null;
  /** List the sections of the page that have a title in the second column. Not together with `aside`. */
  toc?: FieldFlag;
  /** Replaces the back link, title, badges and description. */
  headerLeft?: ReactNode;
  /** The main actions of the page. */
  headerRight?: ReactNode;
  /** Under the header and outside the scroll area, for example tabs. */
  subheader?: ReactNode;
  /** A second column of 320px that stays in view while the content scrolls. */
  aside?: ReactNode;
  /** Under the content and outside the scroll area, for example the buttons of a step. */
  footerLeft?: ReactNode;
  /** Content at the end of the bottom edge, such as the buttons. */
  footerRight?: ReactNode;
  /** A class on the outer element. */
  className?: string;
  /** Styles on the outer element. */
  style?: CSSProperties;
  children?: ReactNode;
}
const MAX_BADGES = 2;

const shows = (slot: ReactNode) => slot !== undefined && slot !== null && typeof slot !== 'boolean';

function Toc({ toc }: { toc: PageToc }) {
  const { t } = useSdI18n();
  const items = useObserved(toc.items);
  const active = useObserved(toc.active);
  useLayoutEffect(() => {
    if (items.length) toc.restore();
  }, [toc, items]);
  if (!items.length) return null;
  return (
    <div className="sd-page__toc" role="navigation" aria-label={t('core.module.layout.page.toc')}>
      {items.map((item, index) => (
        <button
          // The place in the page is the identity: two sections can have the same title.
          key={index}
          type="button"
          className="sd-page__toc-item"
          aria-current={index === active || undefined}
          onClick={() => toc.open(index)}
        >
          {item.title}
        </button>
      ))}
    </div>
  );
}

/** Frame of a page inside the application shell: a header, one scroll area, and room for a second column and a footer. */
export function SdPage({
  title = '',
  description,
  backLink,
  badges,
  width,
  asidePosition,
  headerLeft,
  headerRight,
  subheader,
  aside,
  footerLeft,
  footerRight,
  className,
  style,
  children,
  ...props
}: SdPageProps) {
  const { t } = useSdI18n();
  const noHeader = fieldFlag(props.noHeader);
  const hasToc = fieldFlag(props.toc);
  const [toc] = useState(() => new PageToc());
  const area = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (hasToc && area.current && content.current) return toc.attach(area.current, content.current);
  }, [toc, hasToc]);
  const stop = useScrollStop(area, content);

  const shown = (badges ?? []).filter(
    (badge) => badge.title !== undefined && badge.title !== null && badge.title !== '',
  );
  const types = (badges ?? []).map((badge) => badge.type ?? 'round');
  const misused = types.length > MAX_BADGES || new Set(types).size !== types.length ? types.join(', ') : '';
  useEffect(() => {
    if (misused)
      console.warn(
        `[SdPage] At most ${MAX_BADGES} badges of different types: first the status, then an attribute. Types: ${misused}.`,
      );
  }, [misused]);
  const ignored = !!backLink && !noHeader && shows(headerLeft);
  useEffect(() => {
    if (ignored) console.warn('[SdPage] headerLeft replaces the back link, so backLink does nothing.');
  }, [ignored]);

  const lead = !!backLink || shown.length > 0;
  return (
    <div
      className={'sd-page' + (className ? ' ' + className : '')}
      style={style}
      data-width={width ?? 'full'}
      data-aside={asidePosition === 'start' ? 'start' : undefined}
    >
      {!noHeader && (
        <div className="sd-page__header">
          <div className="sd-page__bar">
            <div className="sd-page__left" data-lead={lead}>
              {shows(headerLeft) ? (
                headerLeft
              ) : (
                <>
                  {backLink && (
                    <SdHref className="sd-page__back" url={backLink} aria-label={t('core.common.back')}>
                      <GlyphArrowLeft />
                    </SdHref>
                  )}
                  <div className="sd-page__titles">
                    <div className="sd-page__title-row">
                      {title && (
                        <div className="sd-page__title" role="heading" aria-level={1}>
                          {title}
                        </div>
                      )}
                      {shown.map((badge, index) => (
                        <SdBadge
                          key={index}
                          size="md"
                          type={badge.type ?? 'round'}
                          color={badge.color}
                          icon={badge.icon}
                          title={badge.title}
                          label={badge.label}
                          tooltip={badge.tooltip}
                        />
                      ))}
                    </div>
                    {description && <div className="sd-page__description">{description}</div>}
                  </div>
                </>
              )}
            </div>
            {shows(headerRight) && <div className="sd-page__right">{headerRight}</div>}
          </div>
          {shows(subheader) && <div className="sd-page__subheader">{subheader}</div>}
        </div>
      )}
      <div
        ref={area}
        className="sd-page__area"
        tabIndex={stop ? 0 : undefined}
        role={stop && title ? 'region' : undefined}
        aria-label={stop && title ? title : undefined}
      >
        <div ref={content} className="sd-page__content">
          <SD_SECTION_REGISTRY.Provider value={hasToc ? toc : null}>{children}</SD_SECTION_REGISTRY.Provider>
        </div>
        {shows(aside) && <div className="sd-page__aside">{aside}</div>}
        {hasToc && <Toc toc={toc} />}
      </div>
      {(shows(footerLeft) || shows(footerRight)) && (
        <div className="sd-page__footer" role="group" aria-label={t('core.module.layout.page.actions')}>
          {shows(footerLeft) && <div className="sd-page__footer-left">{footerLeft}</div>}
          {shows(footerRight) && <div className="sd-page__footer-right">{footerRight}</div>}
        </div>
      )}
    </div>
  );
}

/** A page that shows one record. */
export function SdPageDetail({ width, ...props }: SdPageProps) {
  return <SdPage {...props} width={width ?? 'wide'} />;
}

/** A page to create or change one record. Ask before it is left with `useSdPageFormLeave`. */
export function SdPageForm({ width, ...props }: SdPageProps) {
  return <SdPage {...props} width={width ?? 'medium'} />;
}
