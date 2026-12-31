// Adapted from SDCoreJS Angular v19 at f10b97102 (components/table/src/components/mobile-sort and mobile-toolbar), MIT.
import { useId, useState, type ReactNode, type RefObject } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { SdRadio } from '../../../forms/radio/index.js';
import { SdSegmentedComponent } from '../../../forms/segmented/index.js';
import { SdButton } from '../../button/index.js';
import {
  GlyphArrowDown,
  GlyphArrowUp,
  GlyphArrowUpDown,
  GlyphChevronRight,
  GlyphDownload,
  GlyphEllipsisVertical,
  GlyphFileSpreadsheet,
  GlyphFileText,
  GlyphLoading,
  GlyphSlidersHorizontal,
} from '../../icon/src/lucide.js';
import { columnLabel, leafColumns } from './table-layout.js';
import { TableSheet, useSheet } from './table-sheet.js';
import type { SdTableColumnNormal, SdTableFilterRequest, SdTableOption } from './table.types.js';
import type { ExportTool, TableExport } from './use-table-export.js';

type Direction = 'ASC' | 'DESC';
export const canSortCards = <T,>({ sort, columns }: SdTableOption<T>) =>
  !!sort?.enable && leafColumns(columns).some((column) => column.sortable && !column.hidden);

/** Sorting on a phone: one column and one direction, in a sheet. It offers the columns of the setup as well. */
export function MobileSort<T>({
  option,
  shown,
  request,
  update,
  owner,
  autoId,
  chip,
}: {
  option: SdTableOption<T>;
  shown: readonly SdTableColumnNormal<T>[];
  request: SdTableFilterRequest<T>;
  update: (next: SdTableFilterRequest<T>) => void;
  owner: RefObject<HTMLElement | null>;
  autoId: string;
  /** Beside the filters, not beside the search. */
  chip?: boolean;
}) {
  const { t } = useSdI18n();
  const sheet = useSheet(owner);
  const [wanted, setWanted] = useState<Direction>('ASC');
  const columns = leafColumns(option.columns)
    .filter((column) => column.sortable && !column.hidden)
    .map((column) => shown.find(({ field }) => field === column.field) ?? column);
  const active = request.orderDirection
    ? columns.find((column) => column.field === request.orderBy)
    : undefined;
  const direction = (active && request.orderDirection) || wanted;
  const name = (value: Direction) =>
    t(value === 'ASC' ? 'core.component.table.mobile.sort-asc' : 'core.component.table.mobile.sort-desc');
  const label = active
    ? t('core.component.table.mobile.sort-active', {
        column: columnLabel(active),
        direction: name(direction),
      })
    : t('core.component.table.mobile.sort');
  const sort = (field: string, next?: Direction) =>
    update({
      ...request,
      pageNumber: 0,
      orderBy: field as typeof request.orderBy,
      orderDirection: next,
    });
  const Icon = !active ? GlyphArrowUpDown : direction === 'ASC' ? GlyphArrowUp : GlyphArrowDown;
  const id = autoId && autoId + '-mobile-sort';
  return (
    <>
      {chip ? (
        <button
          type="button"
          className="sd-table__chip"
          data-sorted={!!active || undefined}
          aria-haspopup="dialog"
          aria-label={label}
          data-autoid={id || undefined}
          onClick={sheet.show}
        >
          <Icon aria-hidden="true" />
          {active && <span className="sd-table__chip-text">{columnLabel(active)}</span>}
        </button>
      ) : (
        <span className="sd-table__top-button">
          <SdButton type="text" tooltip={label} prefixIcon={<Icon />} autoId={id} onClick={sheet.show} />
        </span>
      )}
      <TableSheet
        sheet={sheet}
        title={t('core.component.table.mobile.sort')}
        autoId={id && id + '-sheet'}
        action={
          <SdButton
            type="text"
            color="primary"
            size="sm"
            title={t('core.component.table.mobile.sort-clear')}
            disabled={!active}
            autoId={id && id + '-clear'}
            onClick={() => sheet.hide(() => sort(''))}
          />
        }
      >
        <div className="sd-table-sheet__field">
          <SdSegmentedComponent<Direction>
            ariaLabel={t('core.component.table.mobile.sort')}
            items={(['ASC', 'DESC'] as const).map((value) => ({ value, label: name(value) }))}
            option={{ stretch: true }}
            model={direction}
            autoId={id && id + '-direction'}
            onModelChange={(next) => {
              setWanted(next as Direction);
              if (active) sort(active.field, next as Direction);
            }}
          />
          <div className="sd-table-sheet__options">
            <SdRadio
              placeholder={t('core.component.table.mobile.sort')}
              display="column"
              items={columns.map((column) => ({ value: column.field as string, label: columnLabel(column) }))}
              valueField="value"
              displayField="label"
              model={(active?.field as string) ?? null}
              autoId={id && id + '-columns'}
              onModelChange={(field) => sheet.hide(() => sort(String(field), direction))}
            />
          </div>
        </div>
      </TableSheet>
    </>
  );
}

const tiles: Record<ExportTool, { icon: ReactNode; tone: string }> = {
  excel: { icon: <GlyphFileSpreadsheet />, tone: 'success' },
  csv: { icon: <GlyphFileText />, tone: 'info' },
  custom: { icon: <GlyphDownload />, tone: 'primary' },
};
/** The buttons below a table, as a sheet: the files to save and the setup. */
export function MobileTools({
  files,
  exportable,
  setup,
  owner,
  autoId,
}: {
  files: TableExport;
  /** There are rows to save. */
  exportable: boolean;
  setup?: { custom: boolean; open: () => void };
  owner: RefObject<HTMLElement | null>;
  autoId: string;
}) {
  const { t } = useSdI18n();
  const sheet = useSheet(owner);
  const ids = useId();
  const { state, progress } = files;
  const tools = exportable ? files.tools : [];
  if (!tools.length && !setup) return null;
  const id = (part: string) => (autoId ? autoId + '-mobile-' + part : undefined);
  const text = (tool: ExportTool) =>
    tool === 'excel'
      ? ['Excel', t('core.component.table.mobile.export-excel-hint')]
      : tool === 'csv'
        ? ['CSV', t('core.component.table.mobile.export-csv-hint')]
        : [t('core.component.table.export'), t('core.component.table.mobile.export-custom-hint')];
  return (
    <>
      <span className="sd-table__top-button">
        <SdButton
          type="text"
          tooltip={t('core.component.table.mobile.tools')}
          prefixIcon={<GlyphEllipsisVertical />}
          autoId={id('tools')}
          onClick={sheet.show}
        />
      </span>
      <TableSheet sheet={sheet} title={t('core.component.table.mobile.tools-title')} autoId={id('sheet')}>
        {tools.length > 0 && (
          <section className="sd-table-sheet__section" aria-labelledby={ids + 'export'}>
            <h3 id={ids + 'export'}>{t('core.component.table.mobile.tools-export')}</h3>
            <div className="sd-table-sheet__tiles">
              {tools.map((tool) => {
                const busy = state?.tool === tool;
                const [title, hint] = text(tool);
                return (
                  <button
                    key={tool}
                    type="button"
                    className="sd-table-sheet__tool"
                    data-tone={tiles[tool].tone}
                    data-autoid={id(tool === 'custom' ? 'tool-export' : 'tool-export-' + tool)}
                    aria-busy={busy || undefined}
                    aria-disabled={!!state || undefined}
                    onClick={() => {
                      // The sheet shows how far it is, and goes with the end of the export.
                      if (!state) void files.start(tool).then(() => sheet.hide());
                    }}
                  >
                    <span className="sd-table-sheet__tool-icon" aria-hidden="true">
                      {busy ? <GlyphLoading className="sd-table__spin" /> : tiles[tool].icon}
                    </span>
                    <span className="sd-table-sheet__tool-text">
                      <span>{title}</span>
                      <span>{busy ? progress : hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <span className="sd-table__live" role="status">
              {progress}
            </span>
          </section>
        )}
        {setup && (
          <section className="sd-table-sheet__section" aria-labelledby={ids + 'table'}>
            <h3 id={ids + 'table'}>{t('core.component.table.mobile.tools-table')}</h3>
            <button
              type="button"
              className="sd-table-sheet__tool"
              data-row
              data-autoid={id('tool-config')}
              onClick={() => sheet.hide(setup.open, true)}
            >
              <span className="sd-table-sheet__tool-icon" aria-hidden="true">
                <GlyphSlidersHorizontal />
              </span>
              <span className="sd-table-sheet__tool-text">
                <span>{t('core.component.table.setup')}</span>
                <span>{t('core.component.table.mobile.config-hint')}</span>
              </span>
              {setup.custom && (
                <span className="sd-table-sheet__tool-badge">
                  {t('core.component.table.mobile.config-custom')}
                </span>
              )}
              <GlyphChevronRight aria-hidden="true" />
            </button>
          </section>
        )}
      </TableSheet>
    </>
  );
}
