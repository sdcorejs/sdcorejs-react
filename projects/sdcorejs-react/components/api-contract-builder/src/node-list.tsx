// Adapted from SDCoreJS Angular v19 at 085d4788d (components/api-contract-builder/src/components), MIT.
import { useLayoutEffect, useRef } from 'react';
import { useSdI18n } from '../../../core/index.js';
import type { I18nKey, SdI18n } from '../../../i18n/index.js';
import { SdButton } from '../../button/index.js';
import { GlyphPlus, GlyphTrash2 } from '../../icon/src/lucide.js';
import { parseSdApiContractTemplate } from './api-contract.expression.js';
import type { SdApiContractStructuralNode } from './api-contract.schema.js';

export type NodeRecord = Readonly<Record<string, SdApiContractStructuralNode>>;
export type BuilderText = (name: string, params?: Record<string, string | number>) => string;
export const textsOf =
  (t: SdI18n['t']): BuilderText =>
  (name, params) =>
    t(('core.component.api-contract-builder.' + name) as I18nKey, params);

/** A value short enough for one line. */
function literal(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value);
  if (value === null || typeof value !== 'object') return String(value);
  return Array.isArray(value) ? `[${value.length}]` : `{${Object.keys(value).length}}`;
}

/** Where the value of a node comes from, on one line. `missing` when nothing says so. */
function sourceOf({ source, value, type, properties }: SdApiContractStructuralNode, text: BuilderText) {
  if (source) {
    const { kind, references } = parseSdApiContractTemplate(source);
    // The braces of a single reference say nothing. A longer template stays as it is.
    return { line: '← ' + (kind === 'exact' ? (references[0]?.expression ?? source) : source) };
  }
  if (value !== undefined) return { line: '= ' + literal(value) };
  if (type === 'object' && properties)
    return { line: text('summary.field-count', { count: Object.keys(properties).length }) };
  return { line: text('summary.unmapped'), missing: true };
}

export interface NodeListProps {
  nodes: NodeRecord | undefined;
  empty: string;
  addLabel: string;
  readonly?: boolean;
  autoId?: string;
  addId?: string;
  /** The rows and the button open a dialog. */
  dialog?: boolean;
  onAdd: () => void;
  onOpen: (name: string) => void;
  onRemove: (name: string) => void;
}

/** The fields of one place in a contract. A row opens its field, and only removing happens right here. */
export function NodeList(props: NodeListProps) {
  const { nodes, empty, addLabel, readonly, autoId, addId, dialog, onAdd, onOpen, onRemove } = props;
  const { t } = useSdI18n();
  const text = textsOf(t);
  const root = useRef<HTMLDivElement>(null);
  const removed = useRef<number | undefined>(undefined);
  const entries = Object.entries(nodes ?? {});
  useLayoutEffect(() => {
    if (removed.current === undefined) return;
    // The button that had the focus is gone. The next row takes it.
    const buttons = root.current?.querySelectorAll<HTMLElement>(
      '.sd-acb-row__open, .sd-acb-list__add button',
    );
    buttons?.[removed.current]?.focus();
    removed.current = undefined;
  }, [nodes]);
  return (
    <div ref={root} className="sd-acb-list">
      {!entries.length && <div className="sd-acb__note">{empty}</div>}
      {entries.map(([name, node], index) => {
        const { line, missing } = sourceOf(node, text);
        const content = (
          <>
            <span className="sd-acb-row__name">{name}</span>{' '}
            <span className="sd-acb-row__type">{node.type}</span>{' '}
            {node.required === true && <span className="sd-acb-row__required">{text('field.required')}</span>}{' '}
            <span className="sd-acb-row__source" data-missing={missing || undefined} title={line}>
              {line}
            </span>
          </>
        );
        const rowId = autoId && `${autoId}-${name}`;
        return (
          <div key={name} className="sd-acb-row" data-autoid={rowId}>
            {readonly ? (
              <div className="sd-acb-row__open">{content}</div>
            ) : (
              <>
                <button
                  type="button"
                  className="sd-acb-row__open"
                  aria-haspopup={dialog ? 'dialog' : undefined}
                  onClick={() => onOpen(name)}
                >
                  {content}
                </button>
                <button
                  type="button"
                  className="sd-acb-row__remove"
                  aria-label={`${text('node.remove')} ${name}`}
                  title={text('node.remove')}
                  data-autoid={rowId && rowId + '-remove'}
                  onClick={() => {
                    removed.current = index;
                    onRemove(name);
                  }}
                >
                  <GlyphTrash2 />
                </button>
              </>
            )}
          </div>
        );
      })}
      {!readonly && (
        <div className="sd-acb-list__add">
          <SdButton
            type="light"
            size="sm"
            prefixIcon={<GlyphPlus />}
            title={addLabel}
            autoId={addId ?? (autoId && autoId + '-add')}
            onClick={onAdd}
          />
        </div>
      )}
    </div>
  );
}
