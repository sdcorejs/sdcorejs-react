// Adapted from SDCoreJS Angular v19 at 085d4788d (components/api-contract-builder/src/components/api-contract-source-editor), MIT.
import { useMemo, useState } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { SdDate } from '../../../forms/date/index.js';
import { SdDatetime } from '../../../forms/datetime/index.js';
import { SdInput } from '../../../forms/input/index.js';
import { SdInputNumber } from '../../../forms/input-number/index.js';
import { SdSelect } from '../../../forms/select/index.js';
import { SdCodeEditor } from '../../code-editor/index.js';
import { parseSdApiContractTemplate } from './api-contract.expression.js';
import type { SdApiContractDataType, SdApiContractJsonValue } from './api-contract.model.js';
import type { SdApiContractStructuralNode } from './api-contract.schema.js';
import { textsOf } from './node-list.js';
import type { Suggestion } from './suggestions.js';

/**
 * How a node gets its value: from one reference, from a longer template, from a fixed value, or field by field.
 * `none` means that nobody decided yet. It is not a choice in the list.
 */
type Mode = 'source' | 'static' | 'advanced' | 'nested' | 'none';

/** The mode follows from the node, because the contract does not save it. */
function modeOf({ source, value, type }: SdApiContractStructuralNode): Mode {
  if (source !== undefined)
    return !source || parseSdApiContractTemplate(source).kind === 'exact' ? 'source' : 'advanced';
  if (value !== undefined) return 'static';
  return type === 'object' ? 'nested' : 'none';
}
const empty: Record<SdApiContractDataType, SdApiContractJsonValue> = {
  string: '',
  number: 0,
  boolean: false,
  date: '',
  datetime: '',
  object: {},
  array: [],
};
/** The node without its mapping. The keys are gone, not `undefined`. */
function unmapped(node: SdApiContractStructuralNode): SdApiContractStructuralNode {
  const next = { ...node };
  delete next.source;
  delete next.value;
  return next;
}
const texts: readonly SdApiContractDataType[] = ['string', 'date', 'datetime'];
const fits = (from: SdApiContractDataType, to: SdApiContractDataType) =>
  from === to || (texts.includes(from) && texts.includes(to));

/** Where a node gets its value from, and the field that fits the choice. */
export function SourceEditor({
  node,
  suggestions,
  autoId,
  onChange,
}: {
  node: SdApiContractStructuralNode;
  suggestions: readonly Suggestion[];
  autoId?: string;
  onChange: (node: SdApiContractStructuralNode) => void;
}) {
  const { t } = useSdI18n();
  const text = textsOf(t);
  const [state, setState] = useState(() => ({ node, mode: modeOf(node) }));
  let { mode } = state;
  if (state.node !== node) {
    const next = modeOf(node);
    // While a template is typed it can look like a single reference for a moment. The text field stays.
    if (!(mode === 'advanced' && next === 'source')) mode = next;
    setState({ node, mode });
  }
  // A cleared number is 0 in the contract. The field stays empty until the next digit.
  const [cleared, setCleared] = useState(false);

  const { source, value, type } = node;
  const sources = useMemo(() => {
    const fitting = suggestions.filter((suggestion) => fits(suggestion.type, type));
    const list = fitting.length ? fitting : suggestions;
    if (!source || list.some(({ expression }) => expression === source)) return list;
    const { kind, references } = parseSdApiContractTemplate(source);
    // The field it points at is gone. The list still shows it, and the check reports it.
    return kind === 'exact'
      ? [...list, { expression: source, type, display: references[0]?.expression ?? source }]
      : list;
  }, [suggestions, type, source]);

  const map = (mapping: Pick<SdApiContractStructuralNode, 'source' | 'value'>) =>
    onChange({ ...unmapped(node), ...mapping });
  function choose(next: unknown) {
    const chosen = next as Mode;
    setState({ node, mode: chosen });
    if (chosen === 'static') map({ value: empty[type] });
    else if (chosen === 'nested') onChange(unmapped(node));
    else if (
      source === undefined ||
      // A list cannot show a template with other text in it.
      (chosen === 'source' && parseSdApiContractTemplate(source).kind === 'interpolated')
    )
      map({ source: '' });
  }
  const modes: Mode[] = ['source', 'static', 'advanced'];
  if (type === 'object') modes.push('nested');

  const field = { size: 'sm', hideInlineError: true, label: text('mapping.value') } as const;
  const valueId = autoId && autoId + '-static';
  const textValue = value === undefined || value === null ? '' : String(value);
  function control() {
    switch (type) {
      case 'boolean':
        return (
          <SdSelect
            {...field}
            clearable={false}
            autoId={valueId}
            items={['true', 'false'].map((key) => ({ value: key, label: text('boolean.' + key) }))}
            valueField="value"
            displayField="label"
            model={String(value === true)}
            onModelChange={(next) => map({ value: next === 'true' })}
          />
        );
      case 'number':
        return (
          <SdInputNumber
            {...field}
            autoId={valueId}
            model={typeof value !== 'number' || (cleared && value === 0) ? null : value}
            onModelChange={(next) => {
              setCleared(next === null);
              map({ value: next ?? 0 });
            }}
          />
        );
      case 'date':
        return (
          <SdDate
            {...field}
            autoId={valueId}
            model={textValue}
            onModelChange={(next) => map({ value: next ?? '' })}
          />
        );
      case 'datetime':
        return (
          <SdDatetime
            {...field}
            autoId={valueId}
            model={textValue}
            onModelChange={(next) => map({ value: next ?? '' })}
          />
        );
      case 'object':
      case 'array':
        return (
          <SdCodeEditor
            language="json"
            maxHeight="220px"
            ariaLabel={text('mapping.value') + ' JSON'}
            autoId={valueId}
            model={value}
            onModelChange={(next) => {
              // Half typed JSON comes as text. The last valid value stays in the contract.
              if (next && typeof next === 'object') map({ value: next as SdApiContractJsonValue });
            }}
          />
        );
      default:
        return (
          <SdInput
            {...field}
            autoId={valueId}
            model={textValue}
            onModelChange={(next) => map({ value: next ?? '' })}
          />
        );
    }
  }
  return (
    <div className="sd-acb-source">
      <div className="sd-acb-source__mode">
        <SdSelect
          size="sm"
          hideInlineError
          required
          clearable={false}
          autoId={autoId && autoId + '-mode'}
          label={text('mapping.mode')}
          items={modes.map((key) => ({ value: key, label: text('mapping.mode.' + key) }))}
          valueField="value"
          displayField="label"
          model={mode === 'none' ? null : mode}
          onModelChange={choose}
        />
      </div>
      {mode === 'source' && (
        <div className="sd-acb-source__value">
          <SdSelect
            size="sm"
            hideInlineError
            clearable={false}
            autoId={autoId && autoId + '-source'}
            label={text('mapping.source')}
            items={sources}
            valueField="expression"
            displayField="display"
            model={source || null}
            onModelChange={(next) => map({ source: typeof next === 'string' ? next : '' })}
          />
        </div>
      )}
      {mode === 'advanced' && (
        <div className="sd-acb-source__value">
          <SdInput
            size="sm"
            hideInlineError
            autoId={autoId && autoId + '-advanced'}
            label={text('mapping.source')}
            placeholder={'Bearer ${env.token}'}
            model={source ?? ''}
            onModelChange={(next) => map({ source: next ?? '' })}
          />
        </div>
      )}
      {mode === 'static' && (
        <div className="sd-acb-source__value" data-json={type === 'object' || type === 'array' || undefined}>
          {control()}
        </div>
      )}
    </div>
  );
}
