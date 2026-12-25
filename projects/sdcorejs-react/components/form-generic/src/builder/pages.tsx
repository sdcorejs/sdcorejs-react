// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/form-builder), MIT.
import { useEffect, useId, useRef } from 'react';
import { revealInline } from '../../../../core/reveal.js';
import { SdButton, SdButtonItem, SdButtonItemDivider } from '../../../button/index.js';
import { glyph } from '../../../icon/src/glyph.js';
import {
  GlyphArrowLeft,
  GlyphArrowRight,
  GlyphCopy,
  GlyphEllipsis,
  GlyphEye,
  GlyphEyeOff,
  GlyphPlus,
  GlyphTrash2,
} from '../../../icon/src/lucide.js';
import { Help } from './help.js';
import { useBuilder, useBuilderText, useBuilderValue } from './state/builder-context.js';
import { pageLabel } from './state/builder-pages.js';

/** Room for the focus ring at the edges of the strip. */
const RING = 4;

/** The pages of the form. The open one also shows its settings, and has a menu. */
export function Pages({ onRemove }: { onRemove: () => void }) {
  const { store } = useBuilder();
  const { t, tx } = useBuilderText();
  const pages = useBuilderValue((s) => s.pages);
  const active = useBuilderValue((s) => s.activePage.id);
  /** Without navigation the form only shows its first page. The others stay in the schema. */
  const single = useBuilderValue((s) => s.singlePageHidesPages);
  const canDuplicate = useBuilderValue((s) => s.canDuplicatePage);
  const strip = useRef<HTMLDivElement>(null);
  const unseen = useId();
  const index = pages.findIndex(({ id }) => id === active);

  useEffect(() => {
    revealInline(strip.current, strip.current?.querySelector('[aria-pressed="true"]')?.parentElement, RING);
  }, [active, pages.length]);

  return (
    <>
      <div
        ref={strip}
        className="sd-form-builder__pages"
        role="group"
        aria-label={t('core.component.form-generic.pages')}
      >
        {pages.map((page, position) => {
          const hidden = single && position > 0;
          return (
            <span key={page.id} className="sd-form-builder__page-item">
              <button
                type="button"
                className="sd-form-builder__page-tab"
                aria-pressed={page.id === active}
                aria-describedby={hidden ? unseen : undefined}
                data-hidden={hidden || undefined}
                onFocus={(event) => revealInline(strip.current, event.currentTarget, RING)}
                onClick={() => store.inspectPage(page.id)}
              >
                {page.icon && glyph(page.icon)}
                {pageLabel(page, pages, t)}
                {(page.rules?.visible || page.rules?.hidden) && (
                  <span role="img" aria-label={tx('page.rules-hint')} title={tx('page.rules-hint')}>
                    <GlyphEye />
                  </span>
                )}
                {hidden && (
                  <span title={tx('page.hidden-in-single')}>
                    <GlyphEyeOff />
                  </span>
                )}
              </button>
              {page.id === active && (
                <SdButton type="text" size="sm" prefixIcon={<GlyphEllipsis />} tooltip={tx('page.actions')}>
                  <SdButtonItem
                    prefixIcon={<GlyphCopy />}
                    disabled={!canDuplicate}
                    onClick={() => store.duplicatePage()}
                  >
                    {tx('duplicate')}
                  </SdButtonItem>
                  <SdButtonItem
                    prefixIcon={<GlyphArrowLeft />}
                    disabled={index <= 0}
                    onClick={() => store.movePage(active, -1)}
                  >
                    {tx('page.move-left')}
                  </SdButtonItem>
                  <SdButtonItem
                    prefixIcon={<GlyphArrowRight />}
                    disabled={index >= pages.length - 1}
                    onClick={() => store.movePage(active, 1)}
                  >
                    {tx('page.move-right')}
                  </SdButtonItem>
                  <SdButtonItemDivider />
                  <SdButtonItem
                    prefixIcon={<GlyphTrash2 />}
                    color="error"
                    disabled={pages.length <= 1}
                    onClick={onRemove}
                  >
                    {tx('delete')}
                  </SdButtonItem>
                </SdButton>
              )}
            </span>
          );
        })}
        <button type="button" className="sd-form-builder__page-add" onClick={() => store.addPage()}>
          <GlyphPlus />
          {tx('page.add')}
        </button>
      </div>
      {single && (
        <span id={unseen} hidden>
          {tx('page.hidden-in-single')}
        </span>
      )}
      {!canDuplicate && (
        <div className="sd-form-builder__page-note">
          <Help>{tx('page.unsupported')}</Help>
        </div>
      )}
    </>
  );
}
