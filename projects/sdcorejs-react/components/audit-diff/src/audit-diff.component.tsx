// Adapted from SDCoreJS Angular v19 at 085d4788d (components/audit-diff/src/audit-diff.component), MIT.
import { useMemo, type ReactNode } from 'react';
import type { Color } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../core/index.js';
import type { SdI18n } from '../../../i18n/index.js';
import { SdBadge } from '../../badge/index.js';
import {
  sdBuildAuditDiff,
  type SdAuditDiffKind,
  type SdAuditDiffOptions,
  type SdAuditDiffRow,
  type SdAuditDiffSide,
} from './audit-diff.engine.js';
import { ariaName } from '../../../core/aria-name.js';

export type SdAuditDiffMode = 'table' | 'detail-list';

export interface SdAuditDiffValueTemplateContext {
  /** The value after `enumMap`, `format` and `redacted`. */
  readonly value: unknown;
  readonly row: SdAuditDiffRow;
  readonly side: SdAuditDiffSide;
}

export interface SdAuditDiffProps {
  before?: unknown;
  after?: unknown;
  /** Keep the object stable between renders: a new one compares again. */
  options?: SdAuditDiffOptions;
  /** A table with a row per field, or a list that also reads well in a narrow place. */
  mode?: SdAuditDiffMode;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string;
  /** Draws a value in place of its text. */
  renderValue?: (context: SdAuditDiffValueTemplateContext) => ReactNode;
}

const colors: Record<SdAuditDiffKind, Color> = {
  added: 'success',
  removed: 'error',
  changed: 'info',
  unchanged: 'secondary',
};

function stringify(value: unknown): string {
  const seen = new WeakSet<object>();
  try {
    return (
      JSON.stringify(value, (_key, current: unknown) => {
        if (typeof current === 'bigint') return String(current);
        if (typeof current !== 'object' || current === null) return current;
        if (seen.has(current)) return '[Circular]';
        seen.add(current);
        return current;
      }) ?? String(value)
    );
  } catch {
    return String(value);
  }
}

/** The text of a value. `quiet` marks words of the library, such as "Not set". */
function describe(
  row: SdAuditDiffRow,
  side: SdAuditDiffSide,
  t: SdI18n['t'],
): { text: string; quiet?: boolean } {
  if (!(side === 'before' ? row.beforePresent : row.afterPresent))
    return { text: t('core.component.audit-diff.value.not-set'), quiet: true };
  const value = row[side];
  if (value === undefined) return { text: t('core.component.audit-diff.value.undefined'), quiet: true };
  if (value === null) return { text: t('core.component.audit-diff.value.null'), quiet: true };
  if (value instanceof Date) return { text: isNaN(+value) ? String(value) : value.toISOString() };
  if (value === true) return { text: t('core.component.audit-diff.value.true') };
  if (value === false) return { text: t('core.component.audit-diff.value.false') };
  return { text: typeof value === 'object' ? stringify(value) : String(value) };
}

/** Shows what changed between two versions of a record. */
export function SdAuditDiff({
  before,
  after,
  options,
  mode = 'table',
  renderValue,
  ...names
}: SdAuditDiffProps) {
  const { t } = useSdI18n();
  const rootLabel = options?.rootLabel ?? t('core.component.audit-diff.value.label');
  const rows = useMemo(
    () => sdBuildAuditDiff(before, after, { ...options, rootLabel }),
    [before, after, options, rootLabel],
  );
  const label = ariaName(names) || t('core.component.audit-diff.label');
  const value = (row: SdAuditDiffRow, side: SdAuditDiffSide) => {
    if (renderValue) return renderValue({ value: row[side], row, side });
    const { text, quiet } = describe(row, side, t);
    return <span className={quiet ? 'sd-audit-diff__quiet' : undefined}>{text}</span>;
  };
  const name = (row: SdAuditDiffRow) => (
    <>
      <span className="sd-audit-diff__field">{row.label}</span>{' '}
      <SdBadge
        type="tag"
        size="sm"
        color={colors[row.kind]}
        title={t(`core.component.audit-diff.kind.${row.kind}`)}
      />
    </>
  );
  if (!rows.length)
    return (
      <div className="sd-audit-diff__empty" data-audit-empty role="status">
        {t('core.component.audit-diff.empty')}
      </div>
    );
  if (mode === 'detail-list')
    return (
      <dl className="sd-audit-diff__details" aria-label={label}>
        {rows.map((row) => (
          <div key={row.id} className="sd-audit-diff__detail" data-audit-row data-change-kind={row.kind}>
            <dt>{name(row)}</dt>
            {(['before', 'after'] as const).map((side) => (
              <dd key={side} {...{ ['data-audit-' + side]: true }}>
                <span className="sd-audit-diff__side">{t(`core.component.audit-diff.${side}`)}</span>
                {value(row, side)}
              </dd>
            ))}
          </div>
        ))}
      </dl>
    );
  return (
    // A wide table scrolls, also with the keyboard.
    <div className="sd-audit-diff__scroll" role="group" aria-label={label} tabIndex={0}>
      <table className="sd-audit-diff__table">
        <thead>
          <tr>
            <th scope="col">{t('core.component.audit-diff.field')}</th>
            <th scope="col">{t('core.component.audit-diff.before')}</th>
            <th scope="col">{t('core.component.audit-diff.after')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} data-audit-row data-change-kind={row.kind}>
              <th scope="row">{name(row)}</th>
              <td data-audit-before>{value(row, 'before')}</td>
              <td data-audit-after>{value(row, 'after')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
