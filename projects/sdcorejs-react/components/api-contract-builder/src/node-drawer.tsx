// Adapted from SDCoreJS Angular v19 at 085d4788d (components/api-contract-builder/src/components/api-contract-node-drawer), MIT.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { SdInput, type SdInputRef } from '../../../forms/input/index.js';
import type { SdTemporalValueTransform } from '../../../forms/models/index.js';
import { SdSelect } from '../../../forms/select/index.js';
import { SdButton } from '../../button/index.js';
import { SdSideDrawer, type SdSideDrawerRef } from '../../side-drawer/index.js';
import { SD_API_CONTRACT_DATA_TYPES, type SdApiContractDataType } from './api-contract.model.js';
import {
  addSdApiContractProperty,
  changeSdApiContractNodeType,
  createSdApiContractNode,
  getSdApiContractNodeAt,
  removeSdApiContractProperty,
  renameSdApiContractProperty,
  setSdApiContractNodeAt,
  type SdApiContractStructuralNode,
} from './api-contract.schema.js';
import { NodeList, textsOf } from './node-list.js';
import { SourceEditor } from './source-editor.js';
import type { Suggestion } from './suggestions.js';

/** The field to edit. Without a name it is a new one. */
export interface NodeRequest {
  name: string | null;
  node: SdApiContractStructuralNode | null;
  /** Names that are taken at this level, with its own. */
  names: readonly string[];
}
export interface NodeCommit {
  name: string;
  node: SdApiContractStructuralNode;
}

function freeName(taken: object) {
  for (let count = 1; ; count++) {
    const name = 'truong' + (count === 1 ? '' : count);
    if (!Object.hasOwn(taken, name)) return name;
  }
}
const types = SD_API_CONTRACT_DATA_TYPES.map((type) => ({ value: type, label: type }));

/**
 * Edits one field with everything inside it. Nothing reaches the contract before the user saves. Only a missing name
 * and a name that is taken stop the save. The check of the builder reports everything else, so an author can declare
 * one end of a mapping before the other exists.
 */
export function NodeDrawer({
  request,
  open,
  mapped,
  transforms,
  suggestions,
  autoId,
  onOpenChange,
  onSave,
  onClosed,
}: {
  request: NodeRequest;
  open: boolean;
  /** The field gets a value. Without it the field is only declared. */
  mapped: boolean;
  transforms: boolean;
  suggestions: readonly Suggestion[];
  autoId?: string;
  onOpenChange: (open: boolean) => void;
  onSave: (commit: NodeCommit) => void;
  onClosed: () => void;
}) {
  const { t } = useSdI18n();
  const text = textsOf(t);
  const [seed] = useState(() => ({
    name: request.name ?? '',
    node: request.node ?? createSdApiContractNode('string'),
  }));
  const [draft, setDraft] = useState(seed);
  /** Names of the fields on the way to the open one. Empty at the field the drawer was opened for. */
  const [path, setPath] = useState<readonly string[]>([]);
  /** What stands in the field for the name, also while the draft cannot take it. */
  const [typed, setTyped] = useState(seed.name);
  /** Counts the moves between levels. Typing a name also changes the path, but not the level. */
  const [move, setMove] = useState(0);
  const [asking, setAsking] = useState(false);
  const drawer = useRef<SdSideDrawerRef>(null);
  const nameField = useRef<SdInputRef>(null);
  const question = useRef<HTMLDivElement>(null);
  const questionId = useId();

  const pointerOf = (names: readonly string[]) => names.flatMap((name) => ['properties', name]);
  const pointer = pointerOf(path);
  const node = getSdApiContractNodeAt(draft.node, pointer) ?? draft.node;
  const parent = path.length ? getSdApiContractNodeAt(draft.node, pointer.slice(0, -2)) : null;
  const names = path.length ? Object.keys(parent?.properties ?? {}) : request.names;
  const own = path.length ? path.at(-1) : request.name;
  const name = typed.trim();
  const problem = !name
    ? text('node.name-required')
    : name !== own && names.includes(name)
      ? text('node.duplicate-key')
      : undefined;
  const before = useMemo(() => JSON.stringify(seed), [seed]);

  useEffect(() => {
    if (move) nameField.current?.focus();
  }, [move]);
  useEffect(() => {
    if (asking) [...(question.current?.querySelectorAll('button') ?? [])].at(-1)?.focus();
  }, [asking]);

  const update = (next: SdApiContractStructuralNode) =>
    setDraft((current) => ({ ...current, node: setSdApiContractNodeAt(current.node, pointer, next) }));
  function set<K extends keyof SdApiContractStructuralNode>(
    key: K,
    value: SdApiContractStructuralNode[K] | undefined,
  ) {
    const next = { ...node, [key]: value };
    // The contract leaves out what is not set.
    if (value === undefined) delete next[key];
    update(next);
  }
  function rename(value: string) {
    setTyped(value);
    const next = value.trim();
    if (!next) return;
    if (!path.length) return setDraft((current) => ({ ...current, name: next }));
    if (!parent || next === own) return;
    const renamed = renameSdApiContractProperty(parent, own!, next);
    if (renamed === parent) return;
    const above = path.slice(0, -1);
    setDraft((current) => ({
      ...current,
      node: setSdApiContractNodeAt(current.node, pointerOf(above), renamed),
    }));
    setPath([...above, next]);
  }
  function go(next: readonly string[]) {
    setPath(next);
    setTyped(next.at(-1) ?? draft.name);
    setMove((count) => count + 1);
    setAsking(false);
  }
  function leave() {
    setAsking(false);
    drawer.current?.forceClose();
  }
  function save() {
    onSave(draft);
    leave();
  }
  const id = (suffix: string) => autoId && `${autoId}-${suffix}`;
  const field = { size: 'sm', hideInlineError: true } as const;
  const options = { valueField: 'value', displayField: 'label', clearable: false } as const;
  const title = text(request.name === null ? 'drawer.add-title' : 'drawer.edit-title');
  const steps = [draft.name || text('drawer.add-title'), ...path];
  return (
    <SdSideDrawer
      ref={drawer}
      open={open}
      onOpenChange={onOpenChange}
      width="560px"
      disableBackdropClose
      title={title}
      autoId={autoId}
      beforeClose={() => {
        if (JSON.stringify(draft) === before) return true;
        setAsking(true);
        return false;
      }}
      onClosed={onClosed}
      footer={
        <>
          <SdButton
            type="text"
            autoId={id('cancel')}
            title={text('drawer.cancel')}
            onClick={() => void drawer.current?.requestClose()}
          />
          <SdButton
            type="fill"
            color="primary"
            autoId={id('save')}
            disabled={!!problem || !draft.name}
            title={text('drawer.save')}
            onClick={save}
          />
        </>
      }
    >
      <div className="sd-acb-drawer">
        {steps.length > 1 && (
          <nav className="sd-acb-drawer__path" aria-label={title}>
            {steps.map((step, index) =>
              index < steps.length - 1 ? (
                <span key={index}>
                  <button
                    type="button"
                    data-autoid={id('crumb-' + index)}
                    onClick={() => go(path.slice(0, index))}
                  >
                    {step}
                  </button>
                  <span aria-hidden> › </span>
                </span>
              ) : (
                <b key={index} aria-current="location">
                  {step}
                </b>
              ),
            )}
          </nav>
        )}
        <SdInput
          ref={nameField}
          size="sm"
          required
          autoId={id('name')}
          label={text('node.name')}
          model={typed}
          inlineError={typed ? problem : undefined}
          onModelChange={(value) => rename(value ?? '')}
        />
        <SdSelect
          {...field}
          {...options}
          autoId={id('type')}
          label={text('node.type')}
          items={types}
          model={node.type}
          onModelChange={(value) => update(changeSdApiContractNodeType(node, value as SdApiContractDataType))}
        />
        <SdSelect
          {...field}
          {...options}
          autoId={id('required')}
          label={text('node.required')}
          items={['true', 'false'].map((value) => ({ value, label: text('required.' + value) }))}
          model={String(node.required === true)}
          onModelChange={(value) => set('required', value === 'true' || undefined)}
        />
        {(['label', 'description'] as const).map((key) => (
          <SdInput
            key={key}
            {...field}
            autoId={id(key)}
            label={text('node.' + key)}
            model={node[key] ?? ''}
            onModelChange={(value) => set(key, value?.trim() ? value : undefined)}
          />
        ))}
        {transforms && (node.type === 'date' || node.type === 'datetime') && (
          <SdSelect
            {...field}
            {...options}
            autoId={id('transform')}
            label={text('node.transform')}
            items={[
              { value: 'none', label: text('transform.none') },
              { value: 'ISOString', label: 'ISOString' },
              { value: 'UTCString', label: 'UTCString' },
            ]}
            model={node.transform ?? 'none'}
            onModelChange={(value) =>
              set('transform', value === 'none' ? undefined : (value as SdTemporalValueTransform))
            }
          />
        )}
        {mapped && (
          <SourceEditor
            key={move}
            node={node}
            suggestions={suggestions}
            autoId={id('value')}
            onChange={update}
          />
        )}
        {node.type === 'object' && (
          <div className="sd-acb-drawer__fields" role="group" aria-label={text('drawer.fields')}>
            <div className="sd-acb__heading" role="heading" aria-level={2}>
              {text('drawer.fields')}
            </div>
            <NodeList
              nodes={node.properties}
              empty={text('node.empty')}
              addLabel={text('node.add-property')}
              autoId={id('child')}
              addId={id('add-child')}
              onAdd={() =>
                update(
                  addSdApiContractProperty(
                    node,
                    freeName(node.properties ?? {}),
                    createSdApiContractNode('string'),
                  ),
                )
              }
              onOpen={(child) => go([...path, child])}
              onRemove={(child) => update(removeSdApiContractProperty(node, child))}
            />
          </div>
        )}
        {asking && (
          <div
            ref={question}
            className="sd-acb-drawer__question"
            role="alertdialog"
            aria-labelledby={questionId}
          >
            <span id={questionId}>{text('drawer.discard-confirm')}</span>
            <SdButton
              type="text"
              size="sm"
              color="error"
              autoId={id('discard')}
              title={text('confirm.yes')}
              onClick={leave}
            />
            <SdButton
              type="text"
              size="sm"
              autoId={id('keep')}
              title={text('confirm.no')}
              onClick={() => {
                setAsking(false);
                nameField.current?.focus();
              }}
            />
          </div>
        )}
      </div>
    </SdSideDrawer>
  );
}
