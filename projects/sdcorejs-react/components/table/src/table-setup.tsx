// Adapted from SDCoreJS Angular v19 at f10b97102 (components/table/src/components/config/config.component.ts, .html), MIT.
import { useId, useRef, useState } from 'react';
import { SdCheckbox } from '../../../forms/checkbox/index.js';
import { SdInput } from '../../../forms/input/index.js';
import { SdSwitch } from '../../../forms/switch/index.js';
import { useSdI18n } from '../../../core/index.js';
import { useOptionalSdServices } from '../../../services/provider.js';
import { sdNormalizeSearchText } from '../../../utilities/extensions/src/text-search.js';
import { SdButton } from '../../button/index.js';
import {
  GlyphChevronDown,
  GlyphChevronUp,
  GlyphEllipsis,
  GlyphGripVertical,
  GlyphPin,
  GlyphRotateCcw,
  GlyphSearch,
} from '../../icon/src/lucide.js';
import { SdModal } from '../../modal/index.js';
import { SdTab, SdTabGroup } from '../../tab/index.js';
import {
  clampWidth,
  configuredColumns,
  leafColumns,
  sameColumnSetup,
  widthFromInput,
  widthPx,
  type ConfiguredColumn,
  type ConfiguredTable,
  type TableFilterConfiguration,
} from './table-layout.js';
import type { SdTableOption } from './table.types.js';
import type { TableFilterField } from './filter/filter-fields.js';
import { usePhone } from './use-phone.js';
import { useReorder } from './use-reorder.js';

type Mode = NonNullable<TableFilterConfiguration['mode']>;
/** The Filter tab: which form the user can pick, and which fields the search bar can show. */
export interface TableFilterSetup {
  modeSelectable: boolean;
  /** The form of the option. */
  mode: Mode;
  /** Required fields the query bar cannot show. With them the table could never read. */
  blockedBy: string[];
  fields: { field: string; title: string; required: boolean; invisible: boolean }[];
}
/** Undefined when there is nothing to choose. */
export function tableFilterSetup<T>(
  { filter }: SdTableOption<T>,
  fields: readonly TableFilterField[],
): TableFilterSetup | undefined {
  if (!filter || filter.disabled) return undefined;
  if (!filter.search && fields.every((field) => field.appOwned)) return undefined;
  const search = fields.flatMap((field) => (field.kind === 'search' && !field.item.hidden ? [field] : []));
  const modeSelectable = filter.modeSelectable !== false;
  if (!modeSelectable && !search.length) return undefined;
  return {
    modeSelectable,
    mode: filter.mode ?? 'search-bar',
    blockedBy: search
      .filter((field) => field.required && !field.appOwned && !!field.offBar)
      .map((field) => field.title),
    fields: search.map(({ field, title, required, item }) => ({
      field,
      title,
      required,
      invisible: !!item.invisible,
    })),
  };
}

export interface TableSetupChange {
  /** Present when the columns changed. */
  setup?: ConfiguredTable;
  /** Present when the filter form or its fields changed. */
  filter?: TableFilterConfiguration;
}
interface Props<T> {
  option: SdTableOption<T>;
  setup: ConfiguredTable | undefined;
  filter: TableFilterConfiguration;
  filterSetup: TableFilterSetup | undefined;
  autoId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApply: (change: TableSetupChange) => void;
  onReset: () => void;
}

/** The window where users choose, order and size the columns, and pick the filter form. */
export function TableSetup<T>(props: Props<T>) {
  const { option, setup, filter, filterSetup, open, onOpenChange } = props;
  const { t } = useSdI18n();
  const confirm = useOptionalSdServices()?.confirm;
  const autoId = props.autoId ? props.autoId + '-config' : '';
  const id = (part: string) => (autoId ? autoId + '-' + part : undefined);
  const [initial] = useState(() => configuredColumns(option.columns, setup));
  const [columns, setColumns] = useState(initial);
  const [typed, setTyped] = useState<{ field: string; text: string }>();
  const [mode, setMode] = useState<Mode>(
    (filterSetup?.modeSelectable && filter.mode) || filterSetup?.mode || 'search-bar',
  );
  const [visible, setVisible] = useState(filter.visible);

  /** The width typed in the field, in the limits of the column. */
  function settle(list: ConfiguredColumn[]) {
    if (!typed) return list;
    const column = leafColumns(option.columns).find((item) => item.field === typed.field);
    const width = clampWidth(widthFromInput(typed.text), column?.minWidth, column?.maxWidth);
    return list.map((item) => (item.origin.field === typed.field ? { ...item, width } : item));
  }
  function apply() {
    const next = settle(columns);
    const change: TableSetupChange = {};
    if (!sameColumnSetup({ columns: initial }, { columns: next }))
      change.setup = { columns: next, childWidths: setup?.childWidths };
    if (filterSetup) {
      const own = filterSetup.modeSelectable && mode !== filterSetup.mode ? mode : undefined;
      const changed = filterSetup.fields.some(
        ({ field, invisible }) => (visible[field] ?? !invisible) !== (filter.visible[field] ?? !invisible),
      );
      const modeChanged = filterSetup.modeSelectable && own !== filter.mode;
      if (changed || modeChanged)
        change.filter = { visible, mode: filterSetup.modeSelectable ? own : filter.mode };
    }
    onOpenChange(false);
    if (change.setup || change.filter) props.onApply(change);
  }
  async function reset() {
    if (confirm) {
      try {
        await confirm.confirm(t('core.component.table.config.confirm-reset'));
      } catch {
        return;
      }
    }
    onOpenChange(false);
    props.onReset();
  }

  const list = (
    <SetupColumns
      option={option}
      columns={columns}
      setColumns={setColumns}
      typed={typed}
      setTyped={setTyped}
      settle={() => {
        if (!typed) return;
        setColumns(settle);
        setTyped(undefined);
      }}
      id={id}
    />
  );
  return (
    <SdModal
      open={open}
      onOpenChange={onOpenChange}
      width="sm"
      title={t('core.component.table.setup')}
      autoId={autoId || null}
      footer={
        <>
          <span className="sd-overlay-footer__start">
            <SdButton
              type="text"
              color="primary"
              size="sm"
              prefixIcon={<GlyphRotateCcw />}
              title={t('core.component.table.config.reset')}
              autoId={id('reset')}
              onClick={() => void reset()}
            />
          </span>
          <span className="sd-table-setup__actions">
            <SdButton
              type="outline"
              size="sm"
              title={t('core.component.table.skip')}
              autoId={id('skip')}
              onClick={() => onOpenChange(false)}
            />
            <SdButton
              type="fill"
              color="primary"
              size="sm"
              title={t('core.component.table.apply')}
              autoId={id('apply')}
              onClick={apply}
            />
          </span>
        </>
      }
    >
      <div className="sd-table-setup">
        {filterSetup ? (
          <SdTabGroup aria-label={t('core.component.table.setup')} stretchTabs={false} autoId={id('tab')}>
            <SdTab label={t('core.component.table.config.tab-columns')}>{list}</SdTab>
            <SdTab label={t('core.component.table.filter')}>
              <SetupFilters
                setup={filterSetup}
                mode={mode}
                setMode={setMode}
                visible={visible}
                setVisible={setVisible}
                id={id}
              />
            </SdTab>
          </SdTabGroup>
        ) : (
          list
        )}
      </div>
    </SdModal>
  );
}

function SetupColumns<T>({
  option,
  columns,
  setColumns,
  typed,
  setTyped,
  settle,
  id,
}: {
  option: SdTableOption<T>;
  columns: ConfiguredColumn[];
  setColumns: (change: (columns: ConfiguredColumn[]) => ConfiguredColumn[]) => void;
  typed: { field: string; text: string } | undefined;
  setTyped: (typed: { field: string; text: string }) => void;
  settle: () => void;
  id: (part: string) => string | undefined;
}) {
  const { t } = useSdI18n();
  // The hints for a finger do not name a mouse or a keyboard.
  const phone = usePhone();
  const hintId = useId();
  const [find, setFind] = useState('');
  const [opened, setOpened] = useState<string>();
  const list = useRef<HTMLUListElement>(null);
  const titleOf = ({ title, origin }: ConfiguredColumn) => title || origin.title;
  const keyword = sdNormalizeSearchText(find.trim());
  const rows = columns.filter(
    (column) =>
      !keyword ||
      [titleOf(column), column.origin.title].some((title) => sdNormalizeSearchText(title).includes(keyword)),
  );
  const change = (field: string, part: Partial<ConfiguredColumn>) =>
    setColumns((current) =>
      current.map((column) => (column.origin.field === field ? { ...column, ...part } : column)),
    );
  const reorder = useReorder({
    list,
    keys: columns.map((column) => column.origin.field),
    label: (key) => titleOf(columns.find((column) => column.origin.field === key)!),
    order: (keys) =>
      setColumns((current) =>
        [...current].sort((a, b) => keys.indexOf(a.origin.field) - keys.indexOf(b.origin.field)),
      ),
  });
  const shown = columns.filter((column) => !column.invisible).length;
  const groups = new Set(option.columns.flatMap(({ type, field }) => (type === 'children' ? [field] : [])));
  function summary(column: ConfiguredColumn) {
    if (column.invisible) return t('core.component.table.config.hidden');
    if (groups.has(column.origin.field)) return '';
    const width = column.width || column.origin.width;
    const px = widthPx(width);
    return px !== undefined ? px + ' px' : width || t('core.component.table.config.width-auto');
  }
  return (
    <div className="sd-table-setup__panel">
      <div className="sd-table-setup__toolbar">
        {columns.length > 8 && (
          <div className="sd-table-setup__find">
            <SdInput
              size="sm"
              hideInlineError
              aria-label={t('core.component.table.config.find-column')}
              placeholder={t('core.component.table.config.find-column')}
              suffix={<GlyphSearch aria-hidden="true" />}
              autoId={id('find')}
              model={find}
              onModelChange={(next) => setFind(next ?? '')}
            />
          </div>
        )}
        <span className="sd-table-setup__count">
          {t('core.component.table.config.shown-count', { shown, total: columns.length })}
        </span>
        {(!phone || shown < columns.length) && (
          <SdButton
            type="text"
            color="primary"
            size="sm"
            title={t('core.component.table.config.show-all')}
            autoId={id('show-all')}
            disabled={shown === columns.length}
            onClick={() =>
              setColumns((current) => current.map((column) => ({ ...column, invisible: false })))
            }
          />
        )}
      </div>
      <p className="sd-table-setup__hint" id={hintId}>
        {t(
          keyword
            ? 'core.component.table.config.drag-disabled-search'
            : phone
              ? 'core.component.table.config.drag-hint-touch'
              : 'core.component.table.config.drag-hint',
        )}
      </p>
      {/* Outside the dialog a screen reader may skip it. */}
      <div className="sd-table-setup__live" aria-live="assertive" aria-atomic="true">
        {reorder.message}
      </div>
      <ul className="sd-table-setup__list" ref={list}>
        {rows.map((column) => {
          const { origin } = column;
          const { field } = origin;
          const title = titleOf(column);
          const hidden = !!column.invisible;
          const open = opened === field && reorder.held === undefined;
          const group = groups.has(field);
          const width = column.width || '';
          const text =
            typed?.field === field
              ? typed.text
              : widthPx(width) !== undefined
                ? String(widthPx(width))
                : width;
          const truncate = !!(column.truncate ?? origin.truncate);
          const detailsId = hintId + '-' + field;
          const handle = reorder.handle(field);
          return (
            <li
              key={field}
              className="sd-table-setup__item"
              data-reorder={field}
              data-open={open || undefined}
              data-hidden={hidden || undefined}
              data-held={reorder.held === field || undefined}
            >
              <div className="sd-table-setup__row">
                <button
                  type="button"
                  className="sd-table-setup__handle"
                  title={t('core.component.table.config.drag-handle')}
                  aria-label={t('core.component.table.config.drag-handle') + ': ' + title}
                  aria-describedby={hintId}
                  data-autoid={id('move-' + field)}
                  disabled={!!keyword}
                  onPointerDown={(event) => {
                    if (opened === field) setOpened(undefined);
                    handle.onPointerDown(event);
                  }}
                  onKeyDown={handle.onKeyDown}
                  onBlur={handle.onBlur}
                >
                  <GlyphGripVertical aria-hidden="true" />
                </button>
                <SdCheckbox
                  aria-label={t('core.component.form-builder.display') + ': ' + title}
                  autoId={id('show-' + field)}
                  model={!hidden}
                  onModelChange={(next) => change(field, { invisible: !next })}
                />
                <button
                  type="button"
                  className="sd-table-setup__toggle"
                  aria-expanded={open}
                  aria-controls={open ? detailsId : undefined}
                  data-autoid={id('column-' + field)}
                  onClick={() => setOpened(open ? undefined : field)}
                >
                  <span className="sd-table-setup__title">{title}</span>
                  {!hidden && column.fixed && (
                    <span
                      title={t('core.component.table.config.fixed-label')}
                      className="sd-table-setup__pin"
                    >
                      <GlyphPin aria-label={t('core.component.table.config.fixed-label')} />
                    </span>
                  )}
                  {!hidden && truncate && (
                    <span title={t('core.component.table.config.truncate-label')}>
                      <GlyphEllipsis aria-label={t('core.component.table.config.truncate-label')} />
                    </span>
                  )}
                  <span className="sd-table-setup__width">{summary(column)}</span>
                  {open ? <GlyphChevronUp aria-hidden="true" /> : <GlyphChevronDown aria-hidden="true" />}
                </button>
              </div>
              {open && (
                <div className="sd-table-setup__details" id={detailsId}>
                  <div className="sd-table-setup__fields" data-single={group || undefined}>
                    <div>
                      <SdInput
                        size="sm"
                        hideInlineError
                        label={t('core.component.table.column-header')}
                        placeholder={origin.title}
                        autoId={id('title-' + field)}
                        model={column.title ?? ''}
                        disabled={hidden}
                        onModelChange={(next) => change(field, { title: next ?? '' })}
                      />
                      {title !== origin.title && (
                        <p className="sd-table-setup__hint">
                          {t('core.component.table.config.origin', { title: origin.title })} ·{' '}
                          <button
                            type="button"
                            className="sd-table-setup__restore"
                            disabled={hidden}
                            onClick={() => change(field, { title: origin.title })}
                          >
                            {t('core.component.table.config.restore')}
                          </button>
                        </p>
                      )}
                    </div>
                    {!group && (
                      <SdInput
                        size="sm"
                        hideInlineError
                        label={t('core.component.table.width')}
                        placeholder={
                          widthPx(origin.width) !== undefined
                            ? String(widthPx(origin.width))
                            : origin.width || t('core.component.table.config.width-auto')
                        }
                        suffix={!text || widthPx(text) !== undefined ? 'px' : undefined}
                        autoId={id('width-' + field)}
                        model={text}
                        disabled={hidden}
                        onModelChange={(next) => setTyped({ field, text: next ?? '' })}
                        onSdBlur={settle}
                        onKeyupEnter={settle}
                      />
                    )}
                  </div>
                  <div className="sd-table-setup__options">
                    <SetupOption
                      label={t('core.component.table.config.fixed-label')}
                      hint={t('core.component.table.config.fixed-hint')}
                      autoId={id('fixed-' + field)}
                      value={!!column.fixed}
                      disabled={hidden}
                      onChange={(next) => change(field, { fixed: next })}
                    />
                    {!group && (
                      <SetupOption
                        label={t('core.component.table.config.truncate-label')}
                        hint={t(
                          phone
                            ? 'core.component.table.config.truncate-hint-touch'
                            : 'core.component.table.config.truncate-hint',
                        )}
                        autoId={id('truncate-' + field)}
                        value={truncate}
                        disabled={hidden}
                        onChange={(next) => change(field, { truncate: next })}
                      />
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SetupOption({
  label,
  hint,
  autoId,
  value,
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  autoId?: string;
  value: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="sd-table-setup__option">
      <SdSwitch
        size="sm"
        label={label}
        autoId={autoId}
        model={value}
        disabled={disabled}
        onModelChange={(next) => onChange(!!next)}
      />
      {hint && <p className="sd-table-setup__hint">{hint}</p>}
    </div>
  );
}

function SetupFilters({
  setup,
  mode,
  setMode,
  visible,
  setVisible,
  id,
}: {
  setup: TableFilterSetup;
  mode: Mode;
  setMode: (mode: Mode) => void;
  visible: Record<string, boolean>;
  setVisible: (visible: Record<string, boolean>) => void;
  id: (part: string) => string | undefined;
}) {
  const { t } = useSdI18n();
  const name = useId();
  const blocked = setup.blockedBy.join(', ');
  return (
    <div className="sd-table-setup__panel">
      {setup.modeSelectable && (
        <fieldset className="sd-table-setup__modes">
          <legend>{t('core.component.table.config.filter-kind')}</legend>
          {(['search-bar', 'query-bar'] as const).map((item) => {
            const off = item === 'query-bar' && !!blocked;
            const part = name + item;
            return (
              <label key={item} className="sd-table-setup__mode" data-disabled={off || undefined}>
                <input
                  type="radio"
                  name={name}
                  value={item}
                  checked={mode === item}
                  disabled={off}
                  aria-labelledby={part}
                  aria-describedby={part + '-hint' + (off ? ' ' + part + '-blocked' : '')}
                  data-autoid={id('mode-' + item)}
                  onChange={() => setMode(item)}
                />
                <span>
                  <span className="sd-table-setup__mode-title" id={part}>
                    {t(`core.component.table.config.mode-${item}`)}
                  </span>
                  <span className="sd-table-setup__hint" id={part + '-hint'}>
                    {t(`core.component.table.config.mode-${item}-hint`)}
                  </span>
                  {off && (
                    <span className="sd-table-setup__blocked" id={part + '-blocked'}>
                      {t('core.component.table.config.mode-query-bar-blocked', { titles: blocked })}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}
      {mode === 'search-bar' && setup.fields.length > 0 && (
        <section aria-labelledby={name + 'list'}>
          <h3 className="sd-table-setup__heading" id={name + 'list'}>
            {t('core.component.table.config.filter-list')}
          </h3>
          <p className="sd-table-setup__hint">{t('core.component.table.config.filters-hint-panel')}</p>
          <div className="sd-table-setup__options">
            {setup.fields.map(({ field, title, required, invisible }) => (
              <SetupOption
                key={field}
                label={title}
                hint={required ? t('core.component.table.config.filter-required') : undefined}
                autoId={id('filter-' + field)}
                value={required || (visible[field] ?? !invisible)}
                disabled={required}
                onChange={(next) => setVisible({ ...visible, [field]: next })}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
