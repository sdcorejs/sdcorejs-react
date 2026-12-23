// Adapted from SDCoreJS Angular v19 at 085d4788d (components/preview/src/preview-pdf), MIT.
import type { RefObject } from 'react';
import { useSdI18n } from '../../../../core/index.js';
import { GlyphChevronDown, GlyphChevronUp, GlyphX } from '../../../icon/src/lucide.js';
import type { PdfSearchOptions } from './preview-pdf.types.js';
import { PdfButton } from './pdf-toolbar.js';
import type { PdfSearch } from './use-pdf-search.js';

/** The field that floats over the document. */
export function PdfFind({
  id,
  field,
  term,
  search,
  options,
  part,
  onType,
  onSearch,
  onStep,
  onClose,
}: {
  id: string;
  field: RefObject<HTMLInputElement | null>;
  term: string;
  search: PdfSearch;
  /** Shows the buttons for case and whole words. */
  options: boolean;
  part: (name: string) => string | undefined;
  onType: (value: string, composing: boolean) => void;
  onSearch: (options?: PdfSearchOptions) => void;
  onStep: (by: 1 | -1) => void;
  onClose: () => void;
}) {
  const { t } = useSdI18n();
  const { hits, active, truncated, busy, caseSensitive, wholeWord } = search;
  const searched = !!search.term.trim();
  return (
    <div id={id} className="sd-preview-pdf__find" role="search">
      <input
        ref={field}
        type="text"
        autoComplete="off"
        value={term}
        aria-label={t('core.component.preview-pdf.search-placeholder')}
        placeholder={t('core.component.preview-pdf.search-placeholder')}
        data-autoid={part('search-input')}
        onChange={(event) =>
          onType(event.target.value, (event.nativeEvent as InputEvent).isComposing === true)
        }
        onCompositionEnd={(event) => onType(event.currentTarget.value, false)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          // Enter does not wait for the pause after the last letter.
          if (term !== search.term) onSearch();
          else onStep(event.shiftKey ? -1 : 1);
        }}
      />
      <span
        className="sd-preview-pdf__count"
        role="status"
        data-missed={(searched && !busy && !hits.length) || undefined}
      >
        {searched && (busy ? '…' : `${active + 1} / ${hits.length}${truncated ? '+' : ''}`)}
      </span>
      <PdfButton
        autoId={part('search-prev')}
        action={{
          id: 'prev',
          icon: <GlyphChevronUp />,
          label: t('core.component.preview-pdf.search-prev'),
          shortcut: 'Shift+Enter',
          disabled: !hits.length,
          run: () => onStep(-1),
        }}
      />
      <PdfButton
        autoId={part('search-next')}
        action={{
          id: 'next',
          icon: <GlyphChevronDown />,
          label: t('core.component.preview-pdf.search-next'),
          shortcut: 'Enter',
          disabled: !hits.length,
          run: () => onStep(1),
        }}
      />
      {options && (
        <>
          <span className="sd-preview-pdf__divider" />
          <PdfButton
            autoId={part('search-case')}
            action={{
              id: 'case',
              icon: <span aria-hidden="true">Aa</span>,
              label: t('core.component.preview-pdf.search-case'),
              pressed: caseSensitive,
              run: () => onSearch({ caseSensitive: !caseSensitive }),
            }}
          />
          <PdfButton
            autoId={part('search-whole')}
            action={{
              id: 'whole',
              icon: <u aria-hidden="true">ab</u>,
              label: t('core.component.preview-pdf.search-whole'),
              pressed: wholeWord,
              run: () => onSearch({ wholeWord: !wholeWord }),
            }}
          />
        </>
      )}
      <PdfButton
        autoId={part('search-close')}
        action={{
          id: 'close',
          icon: <GlyphX />,
          label: t('core.component.preview-pdf.search-close'),
          shortcut: 'Esc',
          run: onClose,
        }}
      />
    </div>
  );
}
