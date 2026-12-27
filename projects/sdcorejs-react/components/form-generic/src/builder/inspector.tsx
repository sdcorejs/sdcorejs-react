// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/inspector/inspector), MIT.
import { SdButton } from '../../../button/index.js';
import { GlyphInfo, GlyphTrash2 } from '../../../icon/src/lucide.js';
import { SdTab, SdTabGroup } from '../../../tab/index.js';
import { Help } from './help.js';
import { Data } from './inspector-data.js';
import { FormPanel, Head, HeadIcon, PagePanel } from './inspector-form.js';
import { General } from './inspector-general.js';
import { Layout } from './inspector-layout.js';
import { Rules } from './inspector-rules.js';
import { useBuilder, useBuilderText, useBuilderValue } from './state/builder-context.js';
import { isField, isGroup, isUnknown, type ItemLocation } from './state/builder-document.js';
import { shapeOf } from './state/builder-edit.js';
import { itemIcon, itemLabel, itemTypeLabelKey, paletteIdOf } from './state/builder-palette.js';
import type { InspectorTab } from './state/builder-store.js';

function ItemPanel({ location }: { location: ItemLocation }) {
  const { store, remove } = useBuilder();
  const { t, tx } = useBuilderText();
  const tab = useBuilderValue((s) => s.state.inspectorTab);
  const { item } = location;
  const { key } = shapeOf(item);
  const unknown = isUnknown(item);
  const field = isField(item);
  const tabs: readonly InspectorTab[] = field
    ? ['general', 'data', 'rules', 'layout']
    : ['general', 'rules', 'layout'];
  /** An element that is no field has nothing but conditions there. */
  const titleOf = (name: InspectorTab) =>
    tx(name === 'rules' && !field && !isGroup(item) ? 'conditions' : `tab.${name}`);
  const active = Math.max(0, tabs.indexOf(tab));
  return (
    <>
      <Head
        icon={<HeadIcon name={itemIcon(item)} />}
        title={itemLabel(item, t)}
        detail={
          <>
            {t(itemTypeLabelKey(item))}
            {!!key && (
              <>
                {' · '}
                <code>{key}</code>
              </>
            )}
          </>
        }
        badge={unknown ? item.type : paletteIdOf(item)}
      />
      {unknown ? (
        <div className="sd-form-builder__settings">
          <Help icon={<GlyphInfo />}>{tx('unsupported-note')}</Help>
        </div>
      ) : (
        <SdTabGroup
          aria-label={tx('attribute')}
          selectedIndex={active}
          onSelectedIndexChange={(index) => store.set({ inspectorTab: tabs[index] })}
        >
          {tabs.map((name) => (
            <SdTab key={name} label={titleOf(name)}>
              <div className="sd-form-builder__settings">
                {name === 'general' ? (
                  <General item={item} />
                ) : name === 'data' ? (
                  <Data item={item} />
                ) : name === 'rules' ? (
                  <Rules item={item} />
                ) : (
                  <Layout location={location} />
                )}
              </div>
            </SdTab>
          ))}
        </SdTabGroup>
      )}
      <div className="sd-form-builder__foot">
        <SdButton
          type="light"
          color="error"
          size="sm"
          block
          prefixIcon={<GlyphTrash2 />}
          title={tx('delete')}
          onClick={() => remove(item.id)}
        />
      </div>
    </>
  );
}

/**
 * The settings of the selected element, else of the page or of the form. It only offers what the form does for that kind
 * of element. Every change is one step to undo, and leaving a field ends the step of what was typed there.
 */
export function Inspector() {
  const { store } = useBuilder();
  const location = useBuilderValue((s) => s.selected);
  const page = useBuilderValue((s) => s.state.pageInspected);
  return (
    <div className="sd-form-builder__inspector" onBlur={() => store.sealHistory()}>
      {location ? (
        <ItemPanel key={location.item.id} location={location} />
      ) : page ? (
        <PagePanel />
      ) : (
        <FormPanel />
      )}
    </div>
  );
}
