// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/inspector/inspector), MIT.
import { useId } from 'react';
import { SdTooltip } from '../../../../directives/index.js';
import { SdButton } from '../../../button/index.js';
import { GlyphArrowDown, GlyphArrowUp, GlyphRotateCcw, GlyphUngroup } from '../../../icon/src/lucide.js';
import { sdSpanSource } from '../layout/form-generic-layout.js';
import { Help } from './help.js';
import { Section, useItemEditor } from './inspector-fields.js';
import { Pick } from './pick.js';
import { useBuilder, useBuilderText, useBuilderValue } from './state/builder-context.js';
import { isGroup, type BuilderItem, type ItemLocation } from './state/builder-document.js';
import { shapeOf } from './state/builder-edit.js';
import { GRID_COLUMNS, itemSpan, layoutOf, type LayoutMode } from './state/builder-layout.js';
import { itemLabel } from './state/builder-palette.js';
import { ToggleRow } from './toggle-row.js';

const ROOT = '__none__';
const LEVELS: readonly LayoutMode[] = ['desktop', 'tablet', 'mobile'];
const SPANS = Array.from({ length: GRID_COLUMNS }, (_, index) => ({
  value: index + 1,
  display: `${index + 1}/${GRID_COLUMNS}`,
}));

/** The width at the device that the toolbar shows, and what the other two have. */
function Size({ item }: { item: BuilderItem }) {
  const { store } = useBuilder();
  const { tx } = useBuilderText();
  const viewport = useBuilderValue((s) => s.state.viewport);
  const { type, direction } = shapeOf(item);
  const { set } = useItemEditor(item.id);
  const layout = layoutOf(item);
  /** Where a width that the device does not set itself comes from. */
  const inherited = (level: LayoutMode) => {
    const source = sdSpanSource(layout, level);
    return source === 'own' ? '' : tx(source === 'desktop' ? 'span.follow-desktop' : 'span.default');
  };
  const summary = LEVELS.map((level) => {
    const from = inherited(level);
    return `${tx(`viewport.${level}`)} ${itemSpan(item, level)}${from && ` (${from})`}`;
  });
  return (
    <Section title={tx('layout.size')}>
      <div className="sd-form-builder__inline">
        <Pick
          label={tx('span.at', { viewport: tx(`viewport.${viewport}`) })}
          items={SPANS}
          model={itemSpan(item, viewport)}
          onPick={(span) => {
            if (span) store.setSpan(item.id, span, viewport);
          }}
        />
        <SdButton
          type="outline"
          color="secondary"
          size="sm"
          prefixIcon={<GlyphRotateCcw />}
          title={tx('span.clear')}
          disabled={!!inherited(viewport)}
          onClick={() => store.setSpan(item.id, null, viewport)}
        />
      </div>
      <Help>{summary.join(' · ')}</Help>
      <ToggleRow
        label={tx('new-row')}
        hint={tx('new-row.hint')}
        model={!!layout?.newRow}
        onChange={(on) => store.setNewRow(item.id, on)}
      />
      {type === 'radio' && (
        <Pick
          label={tx('direction')}
          items={[
            { value: 'row', display: tx('direction.row') },
            { value: 'column', display: tx('vertical') },
          ]}
          model={direction || 'row'}
          onPick={(next) => set('direction', next)}
        />
      )}
    </Section>
  );
}

export function Layout({ location: { item, parentId, index } }: { location: ItemLocation }) {
  const { store } = useBuilder();
  const { t, tx } = useBuilderText();
  const order = useId();
  const groups = useBuilderValue((s) => s.groups());
  const last = useBuilderValue((s) => s.childrenOf(parentId).length) - 1;
  const { collapsible } = shapeOf(item);
  const { setCollapsible } = useItemEditor(item.id);
  const group = isGroup(item) ? item : undefined;
  const step = (by: -1 | 1) => {
    const text = tx(by < 0 ? 'move-up' : 'move-down');
    return (
      <SdTooltip content={text}>
        <button
          type="button"
          aria-label={text}
          disabled={by < 0 ? index === 0 : index >= last}
          onClick={() => store.moveBy(item.id, by)}
        >
          {by < 0 ? <GlyphArrowUp /> : <GlyphArrowDown />}
        </button>
      </SdTooltip>
    );
  };
  return (
    <>
      {group ? (
        <Section title={tx('layout.display')}>
          <ToggleRow label={tx('collapsible')} model={!!collapsible} onChange={setCollapsible} />
          <Help>{tx('group-full-width')}</Help>
        </Section>
      ) : (
        <Size item={item} />
      )}
      <Section title={tx('position')}>
        <div className="sd-form-builder__line">
          <span id={order}>{tx('order')}</span>
          <div className="sd-form-builder__stepper" role="group" aria-labelledby={order}>
            {step(-1)}
            {step(1)}
          </div>
        </div>
        {!group && !!groups.length && (
          <Pick
            label={tx('container')}
            items={[
              { value: ROOT, display: tx('container.root') },
              ...groups.map((each) => ({ value: each.id, display: itemLabel(each, t) })),
            ]}
            model={parentId ?? ROOT}
            onPick={(choice) => {
              const to = choice === ROOT ? null : choice;
              if (choice && to !== parentId) store.moveTo(item.id, to);
            }}
          />
        )}
        {group && (
          <SdButton
            type="outline"
            color="secondary"
            size="sm"
            block
            prefixIcon={<GlyphUngroup />}
            title={tx('ungroup')}
            disabled={!group.elements?.length}
            onClick={() => store.ungroup(group.id)}
          />
        )}
      </Section>
    </>
  );
}
