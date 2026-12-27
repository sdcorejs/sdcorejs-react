// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/palette/palette), MIT.
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from 'react';
import { SdSearchField } from '../../../../forms/search-field/index.js';
import { glyph } from '../../../icon/src/glyph.js';
import {
  GlyphArrowDownToLine,
  GlyphChevronDown,
  GlyphChevronRight,
  GlyphCornerDownRight,
  GlyphGripVertical,
  GlyphX,
} from '../../../icon/src/lucide.js';
import { SdTab, SdTabGroup } from '../../../tab/index.js';
import { useBuilder, useBuilderText, useBuilderValue } from './state/builder-context.js';
import { isGroup } from './state/builder-document.js';
import { GRID_COLUMNS } from './state/builder-layout.js';
import {
  itemLabel,
  PALETTE_CATEGORIES,
  SD_FORM_BUILDER_PALETTE,
  type PaletteCategory,
  type PaletteItem,
} from './state/builder-palette.js';
import type { LeftTab } from './state/builder-store.js';
import { Structure } from './structure.js';

export interface PaletteRef {
  /** Shows the components and moves the focus to the search, after the next render. */
  focusSearch(): void;
}
const TABS: readonly LeftTab[] = ['components', 'structure'];

function Entry({ entry }: { entry: PaletteItem }) {
  const { store, drag } = useBuilder();
  const { t } = useBuilderText();
  const label = t(entry.labelKey);
  const arm = (event: ReactPointerEvent) =>
    drag.arm(event.nativeEvent, {
      subject: () => ({ kind: 'new', item: store.createFromPalette(entry) }),
      label,
      icon: entry.icon,
      isGroup: entry.type === 'group',
      span: GRID_COLUMNS,
    });
  function add() {
    const id = store.addFromPalette(entry);
    if (!id) return;
    // Over a narrow canvas this list closes, so the focus goes to the new element. Else it stays to add more.
    if (store.state.compact) store.requestFocus(id);
    else store.set({ reveal: { id, focus: false } });
  }
  return (
    <button
      type="button"
      className="sd-form-builder__entry"
      data-palette-id={entry.id}
      onPointerDown={(event) => event.pointerType !== 'touch' && arm(event)}
      onClick={add}
    >
      {glyph(entry.icon)}
      <span>{label}</span>
      {/* A finger scrolls the list. It drags with the handle. */}
      <span
        className="sd-form-builder__entry-grip"
        aria-hidden="true"
        onPointerDown={(event) => event.pointerType === 'touch' && arm(event)}
      >
        <GlyphGripVertical />
      </span>
    </button>
  );
}

/** Where a click on an entry adds it. */
function Target() {
  const { store } = useBuilder();
  const { t, tx } = useBuilderText();
  const item = useBuilderValue((s) => s.selected)?.item;
  const text =
    item && tx(isGroup(item) ? 'add-target.group' : 'add-target.after', { label: itemLabel(item, t) });
  return (
    <div className="sd-form-builder__target" aria-live="polite">
      {item ? <GlyphCornerDownRight /> : <GlyphArrowDownToLine />}
      <span title={text}>{text ?? tx('add-target.root')}</span>
      {item && (
        <button
          type="button"
          className="sd-form-builder__tool"
          aria-label={tx('add-target.clear')}
          title={tx('add-target.clear')}
          onClick={() => store.select(null)}
        >
          <GlyphX />
        </button>
      )}
    </div>
  );
}

/** The components to add, by a click, by the keyboard or by dragging, and the elements of the page as a tree. */
export function Palette({ ref }: { ref?: Ref<PaletteRef> }) {
  const { store } = useBuilder();
  const { t, tx } = useBuilderText();
  const tab = useBuilderValue((s) => s.state.leftTab);
  const [search, setSearch] = useState('');
  const [folded, setFolded] = useState<ReadonlySet<PaletteCategory>>(new Set());
  const [wanted, setWanted] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => ({
    focusSearch() {
      store.set({ leftTab: 'components' });
      setWanted((count) => count + 1);
    },
  }));
  useEffect(() => {
    // On a narrow canvas the list still slides in, so there is nothing to scroll to yet.
    if (wanted) input.current?.focus({ preventScroll: true });
  }, [wanted]);

  const term = search.trim().toLocaleLowerCase();
  const found = (entry: PaletteItem) =>
    !term ||
    t(entry.labelKey).toLocaleLowerCase().includes(term) ||
    [entry.id, ...entry.keywords].some((word) => word.includes(term));
  const sections = PALETTE_CATEGORIES.map((category) => ({
    category,
    items: SD_FORM_BUILDER_PALETTE.filter((entry) => entry.category === category && found(entry)),
  })).filter(({ items }) => items.length);
  function toggle(category: PaletteCategory) {
    const next = new Set(folded);
    if (!next.delete(category)) next.add(category);
    setFolded(next);
  }

  return (
    <SdTabGroup
      aria-label={tx('left-panel')}
      selectedIndex={TABS.indexOf(tab)}
      onSelectedIndexChange={(index) => store.set({ leftTab: TABS[index] })}
    >
      <SdTab label={tx('tab.components')}>
        <div className="sd-form-builder__search">
          <SdSearchField
            ref={input}
            size="sm"
            model={search}
            clearable
            ariaLabel={tx('search-components')}
            placeholder={tx('search-components')}
            onModelChange={setSearch}
            onCleared={() => setSearch('')}
            onKeyDown={(event) => {
              // The next Escape is for the panel.
              if (event.key !== 'Escape' || !search) return;
              event.stopPropagation();
              setSearch('');
            }}
          />
          <Target />
        </div>
        <div className="sd-form-builder__scroll">
          {sections.map(({ category, items }) => {
            const open = !!term || !folded.has(category);
            return (
              <div key={category}>
                <button
                  type="button"
                  className="sd-form-builder__category"
                  aria-expanded={open}
                  onClick={() => toggle(category)}
                >
                  {open ? <GlyphChevronDown /> : <GlyphChevronRight />}
                  {tx(`category.${category}`)}
                </button>
                {open && (
                  <ul className="sd-form-builder__entries" role="list">
                    {items.map((entry) => (
                      <li key={entry.id}>
                        <Entry entry={entry} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          {!sections.length && <div className="sd-form-builder__none">{tx('no-results')}</div>}
        </div>
      </SdTab>
      <SdTab label={tx('tab.structure')}>
        <Structure />
      </SdTab>
    </SdTabGroup>
  );
}
