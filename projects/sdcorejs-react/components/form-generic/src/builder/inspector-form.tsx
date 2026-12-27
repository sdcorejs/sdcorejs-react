// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/inspector/inspector), MIT.
import type { ReactNode } from 'react';
import { SdButton } from '../../../button/index.js';
import { GlyphArrowLeft, GlyphBraces, GlyphKeyboard, GlyphListChecks } from '../../../icon/src/lucide.js';
import { glyph } from '../../../icon/src/glyph.js';
import { SdInform } from '../../../inform/index.js';
import { Help } from './help.js';
import { Conditions, Icons, Text } from './inspector-fields.js';
import { Pick } from './pick.js';
import { useBuilder, useBuilderText, useBuilderValue } from './state/builder-context.js';
import { pageLabel } from './state/builder-pages.js';
import { ToggleRow } from './toggle-row.js';

/** The head of the inspector: icon, title and a line below it. */
export function Head({
  icon,
  title,
  detail,
  badge,
}: {
  icon: ReactNode;
  title: string;
  detail: ReactNode;
  badge?: string;
}) {
  return (
    <div className="sd-form-builder__head">
      {icon}
      <div className="sd-form-builder__head-text">
        <div className="sd-form-builder__head-title" role="heading" aria-level={2}>
          {title}
        </div>
        <div className="sd-form-builder__head-detail">{detail}</div>
      </div>
      {badge && <code className="sd-form-builder__badge">{badge}</code>}
    </div>
  );
}
export function HeadIcon({ name }: { name: string }) {
  return (
    <span className="sd-form-builder__head-icon" aria-hidden="true">
      {glyph(name)}
    </span>
  );
}

/** The settings of the active page. */
export function PagePanel() {
  const { store } = useBuilder();
  const { t, tx } = useBuilderText();
  const page = useBuilderValue((s) => s.activePage);
  const pages = useBuilderValue((s) => s.pages);
  const unseen = useBuilderValue((s) => s.singlePageHidesPages) && pages[0]?.id !== page.id;
  const back = tx('page.back-to-form');
  return (
    <>
      <Head
        icon={
          // One level below the settings of the form, so this leads back there.
          <button
            type="button"
            className="sd-form-builder__head-icon"
            aria-label={back}
            title={back}
            onClick={() => store.select(null)}
          >
            <GlyphArrowLeft />
          </button>
        }
        title={tx('page.settings')}
        detail={pageLabel(page, pages, t)}
      />
      <div className="sd-form-builder__settings">
        {unseen && <SdInform type="tip" warning description={tx('page.single-hint')} />}
        <Text
          label={tx('page.title')}
          model={page.label}
          onChange={(label) => store.setPageMetadata({ label: label || undefined }, 'page-label:' + page.id)}
        />
        <Text
          rows={3}
          label={tx('page.description')}
          model={page.description}
          onChange={(text) =>
            store.setPageMetadata({ description: text || undefined }, 'page-description:' + page.id)
          }
        />
        <Help>{tx('page.description-hint')}</Help>
        <Icons
          label={tx('page.icon')}
          model={page.icon}
          onChange={(icon) => store.setPageMetadata({ icon })}
        />
        <Conditions
          names={['visible', 'hidden']}
          rules={page.rules}
          onChange={(name, filter) => store.setPageRule(name as 'visible' | 'hidden', filter)}
        />
      </div>
    </>
  );
}

function Setting({
  title,
  count,
  hint,
  icon,
  onManage,
}: {
  title: string;
  count: number;
  hint: string;
  icon: ReactNode;
  onManage: () => void;
}) {
  const { tx } = useBuilderText();
  return (
    <div className="sd-form-builder__setting" role="group" aria-label={title}>
      <div className="sd-form-builder__setting-head">
        <span>{title}</span>
        <span className="sd-form-builder__count">{count}</span>
      </div>
      <Help>{hint}</Help>
      <div>
        <SdButton
          type="outline"
          color="primary"
          size="sm"
          prefixIcon={icon}
          title={tx('manage')}
          onClick={onManage}
        />
      </div>
    </div>
  );
}

/** The settings of the whole form, while nothing is selected. */
export function FormPanel() {
  const { store, openVariables, openValidations, openShortcuts } = useBuilder();
  const { tx } = useBuilderText();
  const navigation = useBuilderValue((s) => s.navigation);
  const unseen = useBuilderValue((s) => s.singlePageHidesPages);
  const variables = useBuilderValue((s) => s.doc.variables.length);
  const validations = useBuilderValue((s) => s.doc.validations.length);
  const title = tx('page.navigation-card');
  return (
    <>
      <Head
        icon={<HeadIcon name="assignment" />}
        title={tx('form-settings')}
        detail={tx('select-field-hint')}
      />
      <div className="sd-form-builder__settings">
        <SdInform type="tip" info description={tx('page.settings-tip')} />
        <div className="sd-form-builder__setting" role="group" aria-label={title}>
          <div className="sd-form-builder__setting-head">{title}</div>
          <Pick
            label={tx('page.navigation')}
            items={(['single', 'tabs', 'steps'] as const).map((value) => ({
              value,
              display: tx(`page.${value}`),
            }))}
            model={navigation?.type ?? 'single'}
            onPick={(mode) => {
              if (mode) store.setNavigation(mode);
            }}
          />
          {unseen && <SdInform type="tip" warning description={tx('page.single-hint')} />}
          {navigation?.type === 'steps' && (
            <ToggleRow
              label={tx('page.linear')}
              model={!!navigation.linear}
              onChange={(linear) => store.setLinear(linear)}
            />
          )}
        </div>
        <Setting
          title={tx('variables')}
          count={variables}
          hint={tx('variables-hint')}
          icon={<GlyphBraces />}
          onManage={openVariables}
        />
        <Setting
          title={tx('form-validations')}
          count={validations}
          hint={tx('form-validations-hint')}
          icon={<GlyphListChecks />}
          onManage={openValidations}
        />
        <div>
          <SdButton
            type="text"
            color="secondary"
            size="sm"
            prefixIcon={<GlyphKeyboard />}
            title={tx('shortcuts')}
            onClick={openShortcuts}
          />
        </div>
      </div>
    </>
  );
}
