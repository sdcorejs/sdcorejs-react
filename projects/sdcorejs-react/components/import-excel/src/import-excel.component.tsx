// Adapted from SDCoreJS Angular v19 at 085d4788d (components/import-excel/src/import-excel.component), MIT.
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import type { Color } from '@sdcorejs/utils/models';
import { useSdConfiguration, useSdI18n } from '../../../core/index.js';
import type { I18nKey } from '../../../i18n/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { useSdExcel } from '../../../services/excel/index.js';
import { useOptionalSdServices } from '../../../services/provider.js';
import { SdTooltip } from '../../../directives/src/tooltip.js';
import { SdBadge } from '../../badge/index.js';
import { SdButton } from '../../button/index.js';
import { SdDataState } from '../../data-state/index.js';
import {
  GlyphCircleCheck,
  GlyphCircleX,
  GlyphFileSpreadsheet,
  GlyphList,
  GlyphTriangleAlert,
} from '../../icon/src/lucide.js';
import { SdModal, type SdModalRef } from '../../modal/index.js';
import { SafeHtml } from '../../table/src/table-cell-content.js';
import { cellNumber } from '../../table/src/table-adapter.js';
import { TablePager } from '../../table/src/table-pager.js';
import {
  addMessages,
  entriesOf,
  formatOf,
  isShown,
  plainText,
  readItems,
  statusOf,
  type ImportStatus,
} from './import-excel.check.js';
import type {
  SdImportExcelItem,
  SdImportExcelOption,
  SdImportExcelValidation,
  SdUploadExcelColumn,
} from './import-excel.model.js';

export type SdImportExcelFilter = 'ALL' | ImportStatus;

export interface SdImportExcelRef {
  /** Shows the dialog without the rows of an earlier file. */
  open(): void;
  /** Closes it. */
  close(): void;
  /** Lets the user pick a file and checks its rows. */
  upload(): Promise<void>;
  /** Hands the rows to `accept` of the option. */
  accept(): Promise<void>;
  /** Replaces the messages of all rows, for example with those of the server. */
  setValidation(validations: readonly SdImportExcelValidation[]): void;
  /** Shows only the rows of one kind. */
  view(filter?: SdImportExcelFilter): void;
  downloadTemplate(): Promise<void>;
  /** Saves the rows on show with their messages. */
  export(): Promise<void>;
}

export interface SdImportExcelProps<T extends object = Record<string, unknown>> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdImportExcelRef>;
  option: SdImportExcelOption<T>;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** It is closed. */
  onClosed?: () => void;
}

const pageSize = 10;
const filters: { value: SdImportExcelFilter; label: I18nKey; icon: ReactNode }[] = [
  { value: 'ALL', label: 'core.component.import-excel.filter-all', icon: <GlyphList /> },
  { value: 'SUCCESS', label: 'core.component.import-excel.filter-success', icon: <GlyphCircleCheck /> },
  { value: 'WARNING', label: 'core.component.import-excel.filter-warning', icon: <GlyphTriangleAlert /> },
  { value: 'ERROR', label: 'core.component.import-excel.filter-error', icon: <GlyphCircleX /> },
];
const colors: Record<ImportStatus, Color> = { SUCCESS: 'success', WARNING: 'warning', ERROR: 'error' };

interface Session<T> {
  items: SdImportExcelItem<T>[];
  file?: File;
  filter: SdImportExcelFilter;
  page: number;
  submitted?: boolean;
}

const nothing: Session<never> = { items: [], filter: 'ALL', page: 0 };
const cellOf = (row: object, field: string) => (row as Record<string, unknown>)[field];
const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error ?? ''));

/** Text the application gives a value. A promise shows its text when it arrives. */
function CustomText<T extends object>({
  item,
  column,
}: {
  item: SdImportExcelItem<T>;
  column: SdUploadExcelColumn<T>;
}) {
  const result = useMemo(() => {
    try {
      return column.transform?.(cellOf(item.data, column.field), item.data);
    } catch (error) {
      console.error('[SdImportExcel] Column "' + column.field + '" could not show a value.', error);
      return undefined;
    }
  }, [item.data, column]);
  const [late, setLate] = useState<{ of: unknown; text?: string | null }>();
  useEffect(() => {
    if (!(result instanceof Promise)) return;
    let current = true;
    result.then(
      (text) => current && setLate({ of: result, text }),
      (error: unknown) =>
        console.error('[SdImportExcel] Column "' + column.field + '" could not show a value.', error),
    );
    return () => {
      current = false;
    };
  }, [result, column.field]);
  const text = result instanceof Promise ? late?.of === result && late.text : result;
  return text ? <SafeHtml html={String(text)} /> : null;
}

function Cell<T extends object>({
  item,
  column,
}: {
  item: SdImportExcelItem<T>;
  column: SdUploadExcelColumn<T>;
}) {
  const { format } = useSdConfiguration();
  const dates = useSdDateTime();
  const { field } = column;
  const value = cellOf(item.data, field);
  if (item.meta.error[field] !== undefined) {
    // The person looks for what the file has.
    const origin = cellOf(item.meta.origin, field) ?? value;
    return <>{origin instanceof Date ? origin.toISOString() : String(origin ?? '')}</>;
  }
  if (column.transform) return <CustomText item={item} column={column} />;
  if (value === undefined || value === null || value === '') return null;
  switch (column.type) {
    case 'number':
      return <>{cellNumber(format.number).format(Number(value))}</>;
    case 'bool':
      return <input type="checkbox" checked={value === true} disabled readOnly aria-label={column.title} />;
    case 'date':
    case 'datetime':
    case 'time':
      return <>{dates.toFormat(value, formatOf(column)) || String(value)}</>;
    case 'array': {
      const entries = entriesOf(value, column.divideString);
      return (
        <details className="sd-import-excel__entries">
          <summary>
            {entries.length} {column.unitString}
          </summary>
          <ul>
            {entries.map((entry, index) => (
              <li key={index}>{entry}</li>
            ))}
          </ul>
        </details>
      );
    }
    default:
      return <>{String(value)}</>;
  }
}

/** The messages of a row. The first one shows, the others open. */
function RowStatus<T>({ item }: { item: SdImportExcelItem<T> }) {
  const { t } = useSdI18n();
  // Two checks can say the same.
  const errors = [...new Set(item.meta.errorMessages)];
  const warnings = [...new Set(item.meta.warningMessages)];
  const [first] = [...errors, ...warnings];
  if (first === undefined)
    return <span className="sd-import-excel__valid">{t('core.component.import-excel.valid-data')}</span>;
  const list = (messages: string[], kind: 'error' | 'warning') =>
    messages.map((message) => (
      <li key={kind + message} className={'sd-import-excel__' + kind}>
        <strong>{t(`core.component.import-excel.filter-${kind}`)}:</strong> <SafeHtml html={message} />
      </li>
    ));
  return (
    <details className="sd-import-excel__issues">
      <summary>
        <SafeHtml html={first} />
        <span className="sd-import-excel__issue-count">
          {t('core.component.import-excel.issue-count', { count: errors.length + warnings.length })}
        </span>
      </summary>
      <ul>
        {list(errors, 'error')}
        {list(warnings, 'warning')}
      </ul>
    </details>
  );
}

/** Reads an Excel file, shows what is wrong with its rows and hands the correct ones to the application. */
export function SdImportExcel<T extends object = Record<string, unknown>>({
  ref,
  option,
  autoId,
  onClosed,
}: SdImportExcelProps<T>) {
  const { t } = useSdI18n();
  const excel = useSdExcel();
  const dates = useSdDateTime();
  const notify = useOptionalSdServices()?.notify;
  const modal = useRef<SdModalRef>(null);
  const [session, setSession] = useState<Session<T>>(nothing);
  const [busy, setBusy] = useState<'read' | 'accept' | 'template' | 'export'>();
  // Opening the dialog again drops the work of the file before.
  const run = useRef(0);
  const { items, file, filter, page, submitted } = session;
  const limit = option.limit || 1000;
  const counts = { ALL: items.length, SUCCESS: 0, WARNING: 0, ERROR: 0 };
  for (const item of items) counts[statusOf(item)]++;
  const filtered = filter === 'ALL' ? items : items.filter((item) => statusOf(item) === filter);
  const rows = filtered.slice(page * pageSize, (page + 1) * pageSize);
  const columns = option.columns.filter(isShown);
  const change = (next: Partial<Session<T>>) => setSession((old) => ({ ...old, ...next }));
  const fail = (error: unknown) => {
    console.error('[SdImportExcel]', error);
    notify?.error(reasonOf(error) || t('core.component.import-excel.generic-error'));
  };
  const canAccept = !!items.length && !counts.ERROR && !submitted && !busy;

  const upload = async () => {
    const id = ++run.current;
    const current = () => run.current === id;
    try {
      const result = await excel.upload();
      if (!result.file || !current()) return;
      setBusy('read');
      const read = await readItems(result.items, option, t, dates, limit);
      if (!current()) return;
      if (typeof read === 'string') return void notify?.warning(read);
      setSession({ items: read, file: result.file, filter: 'ALL', page: 0 });
    } catch (error) {
      if (current()) fail(error);
    } finally {
      if (current()) setBusy(undefined);
    }
  };
  const accept = async () => {
    if (!canAccept || !file) return;
    const id = run.current;
    setBusy('accept');
    try {
      const messages = await option.accept(
        items.map(({ data }) => data),
        { file },
      );
      if (run.current !== id) return;
      const next = messages?.length ? addMessages(items, messages, true) : items;
      const refused = next.some((item) => statusOf(item) === 'ERROR');
      change({ items: next, submitted: !refused, ...(refused && { filter: 'ERROR', page: 0 }) });
    } catch (error) {
      if (run.current === id) fail(error);
    } finally {
      if (run.current === id) setBusy(undefined);
    }
  };
  const saved = async (kind: 'template' | 'export', work: () => Promise<void>) => {
    if (busy) return;
    const id = run.current;
    setBusy(kind);
    try {
      await work();
    } catch (error) {
      fail(error);
    } finally {
      if (run.current === id) setBusy(undefined);
    }
  };
  const downloadTemplate = () =>
    saved('template', async () => {
      const sheets = await Promise.all(
        (option.sheets ?? []).map(async ({ name, items: list, headers }) => ({
          name,
          headers,
          items: typeof list === 'function' ? await list() : list,
        })),
      );
      await excel.generateTemplate({
        fileName: option.fileName || 'Template',
        columns: columns.map(({ field, title, width, required, description, fontColor, fill }) => ({
          field,
          title,
          width,
          required,
          description,
          fontColor,
          fill,
        })),
        sheets,
      });
    });
  const save = () =>
    saved('export', () =>
      excel.export({
        ...(option.fileName && { fileName: option.fileName }),
        columns: [
          { field: 'sdMessage', title: t('core.component.import-excel.message-column'), width: '250px' },
          ...columns.map(({ field, title, width, required }) => ({ field, title, width, required })),
        ],
        items: filtered.map(({ meta }) => {
          const messages = meta.errorMessages.length ? meta.errorMessages : meta.warningMessages;
          return {
            ...Object.fromEntries(columns.map(({ field }) => [field, cellOf(meta.origin, field)])),
            sdMessage: messages.length
              ? [...new Set(messages)].map(plainText).join('\n')
              : t('core.component.import-excel.success'),
          };
        }),
      }),
    );
  const view = (next: SdImportExcelFilter = 'ALL') => change({ filter: next, page: 0 });
  useImperativeHandle(ref, () => ({
    open() {
      run.current++;
      setSession(nothing);
      setBusy(undefined);
      modal.current?.open();
    },
    close: () => modal.current?.close(),
    upload,
    accept,
    setValidation: (validations) =>
      setSession((old) => ({ ...old, items: addMessages(old.items, validations, true), page: 0 })),
    view,
    downloadTemplate,
    export: save,
  }));

  const chooseHint = t('core.component.import-excel.choose-hint', { limit });
  const entry = (
    <div className="sd-import-excel__entry">
      <SdDataState
        state="empty"
        fontSet="lucide"
        icon="file-spreadsheet"
        title={t('core.component.import-excel.title')}
        message={chooseHint}
      />
      <div className="sd-import-excel__actions">
        <SdButton
          autoId={autoId && autoId + '-choose'}
          type="fill"
          color="primary"
          prefixIcon="upload"
          title={t('core.component.import-excel.choose-file')}
          onClick={() => void upload()}
        />
        <SdButton
          autoId={autoId && autoId + '-template'}
          type="text"
          color="secondary"
          prefixIcon="download"
          loading={busy === 'template'}
          title={t('core.component.import-excel.template')}
          onClick={() => void downloadTemplate()}
        />
      </div>
    </div>
  );
  const table = (
    // A wide table scrolls, also with the keyboard.
    <div
      className="sd-import-excel__scroll"
      role="region"
      tabIndex={0}
      aria-label={t('core.component.import-excel.preview')}
    >
      <table className="sd-import-excel__table">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col" className="sd-import-excel__status">
              {t('core.component.import-excel.status')}
            </th>
            {columns.map(({ field, title, width, required }) => (
              <th key={field} scope="col" style={{ minWidth: width || '180px' }}>
                {title}
                {required && <span className="sd-import-excel__required"> *</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <tr key={item.meta.excelIndex} data-import-row={statusOf(item)}>
              <th scope="row">
                <SdBadge type="tag" size="sm" color={colors[statusOf(item)]} title={item.meta.excelIndex} />
              </th>
              <td className="sd-import-excel__status">
                <RowStatus item={item} />
              </td>
              {columns.map((column) => {
                const error = item.meta.error[column.field];
                const warning = item.meta.warning[column.field];
                const cell = <Cell item={item} column={column} />;
                return (
                  <td key={column.field} data-invalid={error ? 'error' : warning ? 'warning' : undefined}>
                    {error || warning ? (
                      <SdTooltip content={error || warning} position="top">
                        <span className="sd-import-excel__marked">{cell}</span>
                      </SdTooltip>
                    ) : (
                      cell
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  const preview = (
    <>
      <div className="sd-import-excel__file">
        <span className="sd-import-excel__file-icon" aria-hidden="true">
          <GlyphFileSpreadsheet />
        </span>
        <div className="sd-import-excel__file-info">
          <strong>{file?.name}</strong>
          <span>{t('core.component.import-excel.row-count', { count: items.length })}</span>
        </div>
        <SdButton
          type="text"
          color="secondary"
          prefixIcon="upload"
          disabled={busy === 'accept'}
          title={t('core.component.import-excel.replace-file')}
          onClick={() => void upload()}
        />
      </div>
      <div
        className="sd-import-excel__filters"
        role="group"
        aria-label={t('core.component.import-excel.status')}
      >
        {filters.map(({ value, label, icon }) => (
          <button
            key={value}
            type="button"
            className="sd-import-excel__filter"
            data-import-filter={value}
            aria-pressed={filter === value}
            onClick={() => view(value)}
          >
            <span className="sd-import-excel__filter-icon" aria-hidden="true">
              {icon}
            </span>
            {t(label)} <span className="sd-import-excel__count">{counts[value]}</span>
          </button>
        ))}
      </div>
      {rows.length ? (
        <>
          {table}
          <TablePager
            page={{
              rows: rows as never[],
              total: filtered.length,
              hasMore: (page + 1) * pageSize < filtered.length,
            }}
            request={{ pageSize, pageNumber: page } as never}
            option={{ hidePageSize: true }}
            offset={page * pageSize}
            busy={false}
            update={({ pageNumber }) => change({ page: pageNumber })}
          />
        </>
      ) : (
        <SdDataState
          state="empty"
          compact
          title={t('core.component.import-excel.no-filter-results')}
          message={t('core.component.import-excel.no-filter-results-hint')}
          actionLabel={t('core.component.import-excel.see-all')}
          onAction={() => view()}
        />
      )}
    </>
  );
  const footer = !!items.length && busy !== 'read' && (
    <>
      <div className="sd-overlay-footer__start sd-import-excel__note" role="status">
        {counts.ERROR ? (
          <span className="sd-import-excel__error">
            {t('core.component.import-excel.blocked-errors', { count: counts.ERROR })}
          </span>
        ) : (
          submitted && (
            <span className="sd-import-excel__valid">{t('core.component.import-excel.submitted')}</span>
          )
        )}
      </div>
      <SdButton
        type="text"
        color="secondary"
        prefixIcon="download"
        loading={busy === 'export'}
        disabled={!filtered.length}
        title={t('core.component.import-excel.download')}
        onClick={() => void save()}
      />
      <SdButton
        autoId={autoId && autoId + '-accept'}
        type="fill"
        color="primary"
        loading={busy === 'accept'}
        disabled={!canAccept && busy !== 'accept'}
        title={t('core.component.import-excel.confirm-save')}
        onClick={() => void accept()}
      />
    </>
  );
  return (
    <SdModal
      ref={modal}
      autoId={autoId}
      title={option.title || t('core.component.import-excel.title')}
      width="1120px"
      footer={footer || undefined}
      onClosed={() => {
        // A file that is still being read belongs to a dialog that is gone.
        run.current++;
        setBusy(undefined);
        onClosed?.();
      }}
    >
      <div className="sd-import-excel" aria-busy={busy === 'read'}>
        {busy === 'read' ? (
          <SdDataState state="loading" title={t('core.component.import-excel.loading')} message="" />
        ) : items.length ? (
          preview
        ) : (
          entry
        )}
      </div>
    </SdModal>
  );
}
