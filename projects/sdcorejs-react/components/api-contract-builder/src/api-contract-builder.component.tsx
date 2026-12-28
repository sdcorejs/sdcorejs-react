// Adapted from SDCoreJS Angular v19 at 085d4788d (components/api-contract-builder/src/api-contract-builder.component), MIT.
import { use, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { SdInput } from '../../../forms/input/index.js';
import { SdSelect } from '../../../forms/select/index.js';
import { SdButton } from '../../button/index.js';
import { SdCodeEditor } from '../../code-editor/index.js';
import { GlyphFileText, GlyphPlus, GlyphTrash2 } from '../../icon/src/lucide.js';
import {
  resolveSdApiContractConfiguration,
  SD_API_CONTRACT_CONFIGURATION,
} from './api-contract.configuration.js';
import {
  SD_API_CONTRACT_HTTP_METHODS,
  SD_API_CONTRACT_VERSION,
  type SdApiContract,
  type SdApiContractDiagnostic,
  type SdApiContractHttpMethod,
} from './api-contract.model.js';
import {
  addSdApiContractProperty,
  cloneSdApiContract,
  cloneSdApiContractNode,
  createSdApiContractNode,
  formatSdApiContractExpression,
  getSdApiContractNodeAt,
  listSdApiContractResponseFields,
  listSdApiContractSchemaFields,
  removeSdApiContractProperty,
  renameSdApiContractProperty,
  resolveSdApiContractResponsePath,
  sdApiContractRecordRemove,
  sdApiContractRecordRename,
  sdApiContractRecordSet,
  setSdApiContractNodeAt,
  type SdApiContractStructuralNode,
} from './api-contract.schema.js';
import { serializeSdApiContract } from './api-contract.serializer.js';
import { validateSdApiContract } from './api-contract.validation.js';
import { DiagnosticList } from './diagnostic-list.js';
import { NodeDrawer, type NodeCommit, type NodeRequest } from './node-drawer.js';
import { NodeList, textsOf, type NodeRecord } from './node-list.js';
import { suggestionsOf } from './suggestions.js';

export interface SdApiContractBuilderProps {
  /** The contract. The builder never writes into it: each change gives a new object. */
  model?: SdApiContract | null;
  /** `view` shows a summary, the check and the JSON. */
  mode?: 'edit' | 'view';
  /** Every step stays open to read, but nothing can be changed. */
  disabled?: boolean;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  onModelChange?: (contract: SdApiContract) => void;
  /** What the check found. Also called once for the first contract. */
  onDiagnosticsChange?: (diagnostics: readonly SdApiContractDiagnostic[]) => void;
  /** Called once at the start, and then only when the contract becomes valid or stops being valid. */
  onValidChange?: (valid: boolean) => void;
}

const steps = ['general', 'input', 'request', 'response', 'output', 'review'] as const;
type Step = (typeof steps)[number];
function stepOf(path: string): Step {
  if (path.startsWith('input.')) return 'input';
  if (path.startsWith('req')) return 'request';
  if (path.startsWith('res')) return 'response';
  return path.startsWith('output') ? 'output' : 'general';
}

const layers = ['input.schema', 'req.body', 'res.body', 'output.schema'] as const;
type Layer = (typeof layers)[number];
type RecordPlace = 'req.path' | 'req.query' | 'req.headers' | 'res.headers';

const read = (contract: SdApiContract, place: string): unknown =>
  place
    .split('.')
    .reduce<unknown>((value, key) => (value as Record<string, unknown> | undefined)?.[key], contract);
/** The contract with another value in one place. `undefined` takes the key out. */
function write(contract: SdApiContract, place: string, value: unknown): SdApiContract {
  const [section, key] = place.split('.') as [keyof SdApiContract, string];
  const next: Record<string, unknown> = { ...(contract[section] as object), [key]: value };
  if (value === undefined) delete next[key];
  return { ...contract, [section]: next };
}
/** The fields of a list belong to its element. */
const insideOf = (node: SdApiContractStructuralNode) =>
  node.type === 'array' && node.items ? ['items'] : [];

/** A field after its drawer was saved. A new name keeps the place of the field. */
function saveField(root: SdApiContractStructuralNode, previous: string | null, { name, node }: NodeCommit) {
  const inside = insideOf(root);
  let holder = getSdApiContractNodeAt(root, inside);
  if (!holder) return root;
  if (previous !== null && previous !== name) holder = renameSdApiContractProperty(holder, previous, name);
  holder = Object.hasOwn(holder.properties ?? {}, name)
    ? setSdApiContractNodeAt(holder, ['properties', name], node)
    : addSdApiContractProperty(holder, name, node);
  return setSdApiContractNodeAt(root, inside, holder);
}

/** A copy of a part of the response as output. Each branch of an object gets its own source. */
function adopt(node: SdApiContractStructuralNode, path: readonly string[]): SdApiContractStructuralNode {
  if (node.type !== 'object' || !node.properties)
    return { ...cloneSdApiContractNode(node), source: formatSdApiContractExpression('res', path) };
  const properties = Object.fromEntries(
    Object.entries(node.properties).map(([key, child]) => [key, adopt(child, [...path, key])]),
  );
  return cloneSdApiContractNode({ ...node, properties });
}

const statusOf = (text: string) => {
  const codes = text
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    // A code that is not a number stays, so that the check reports it.
    .map(Number);
  return codes.length === 1 ? codes[0]! : codes;
};
const statusText = (status: number | readonly number[] | undefined) =>
  ([] as unknown[]).concat(status ?? []).join(', ');

const broken: SdApiContractDiagnostic = {
  code: 'contract.invalid',
  severity: 'error',
  path: '',
  message: 'The pasted text is not valid JSON. The contract was left unchanged.',
};

/**
 * Builds the contract of an API: what the frontend gives, the request, the response, and what the frontend gets back.
 * It never sends a request and never sees the value of a variable.
 */
export function SdApiContractBuilder({
  model,
  mode = 'edit',
  disabled,
  autoId,
  onModelChange,
  onDiagnosticsChange,
  onValidChange,
}: SdApiContractBuilderProps) {
  const { t } = useSdI18n();
  const text = textsOf(t);
  const contract = model ?? null;
  const readonly = !!disabled || mode === 'view';
  const given = use(SD_API_CONTRACT_CONFIGURATION);
  const configuration = useMemo(() => resolveSdApiContractConfiguration(given), [given]);
  const [step, setStep] = useState<Step>('general');
  const stepButtons = useRef<HTMLElement>(null);

  /** JSON as it is typed in the last step. `keep` holds the value that the editor gave, so its text stays. */
  const [typing, setTyping] = useState<{
    broken: boolean;
    keep?: { value: unknown; contract: SdApiContract };
  }>({
    broken: false,
  });
  const pasted = useRef(false);
  const json = useMemo(() => serializeSdApiContract(contract), [contract]);

  const checked = useMemo(
    () => (contract ? validateSdApiContract(contract, configuration) : []),
    [contract, configuration],
  );
  const diagnostics = useMemo(
    () => (typing.broken ? [broken, ...checked] : checked),
    [typing.broken, checked],
  );
  const told = useRef<{ diagnostics?: string; valid?: boolean }>({});
  useEffect(() => {
    const seen = JSON.stringify(diagnostics);
    if (told.current.diagnostics !== seen) {
      told.current.diagnostics = seen;
      onDiagnosticsChange?.(diagnostics);
    }
    const valid = !diagnostics.some(({ severity }) => severity === 'error');
    if (told.current.valid !== valid) {
      told.current.valid = valid;
      onValidChange?.(valid);
    }
  });

  const suggestions = useMemo(() => suggestionsOf(contract, configuration, t), [contract, configuration, t]);
  /** There is one drawer, and so one draft. It says which list asked for it. */
  const [edited, setEdited] = useState<{ place: Layer | RecordPlace; request: NodeRequest; key: number }>();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<{ text: string; value: unknown }>();

  const change = (next: SdApiContract) => onModelChange?.(next);
  const put = (place: string, value: unknown) => contract && change(write(contract, place, value));
  function goTo(next: Step) {
    setStep(next);
    // Half typed JSON is gone with its editor, and so is what was wrong with it.
    if (next !== 'review') setTyping({ broken: false });
  }
  function edit(place: Layer | RecordPlace, request: NodeRequest) {
    if (readonly) return;
    setEdited((last) => ({ place, request, key: (last?.key ?? 0) + 1 }));
    setOpen(true);
  }
  function save(commit: NodeCommit) {
    if (!edited || !contract) return;
    const { place, request } = edited;
    const value = read(contract, place);
    if ((layers as readonly string[]).includes(place)) {
      if (value) put(place, saveField(value as SdApiContractStructuralNode, request.name, commit));
      return;
    }
    const record = (value ?? {}) as NodeRecord;
    const renamed =
      request.name === null ? record : sdApiContractRecordRename(record, request.name, commit.name);
    put(place, sdApiContractRecordSet(renamed, commit.name, commit.node));
  }
  function readJson(value: unknown) {
    const canonical = pasted.current;
    pasted.current = false;
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      setTyping((current) => ({ ...current, broken: true }));
      return;
    }
    const next = cloneSdApiContract(value as SdApiContract);
    setTyping({ broken: false, keep: canonical ? undefined : { value, contract: next } });
    change(next);
  }

  const id = (suffix: string) => (autoId ? `${autoId}-${suffix}` : undefined);
  const field = { size: 'sm', hideInlineError: true, disabled: readonly } as const;
  const options = { valueField: 'value', displayField: 'label' } as const;
  const note = (name: string) => <div className="sd-acb__note">{text(name)}</div>;
  const heading = (name: string) => (
    <div className="sd-acb__heading" role="heading" aria-level={2}>
      {text(name)}
    </div>
  );
  const names = (nodes: object | undefined) => Object.keys(nodes ?? {});

  function layer(place: Layer, name: string) {
    const root = contract && (read(contract, place) as SdApiContractStructuralNode | undefined);
    if (!root) return note('empty.section');
    const holder = getSdApiContractNodeAt(root, insideOf(root)) ?? root;
    const ask = (field: string | null) =>
      edit(place, {
        name: field,
        node: field === null ? null : (holder.properties?.[field] ?? null),
        names: names(holder.properties),
      });
    return (
      <NodeList
        nodes={holder.properties}
        empty={text('node.empty')}
        addLabel={text('node.add-property')}
        readonly={readonly}
        dialog
        autoId={id(name)}
        onAdd={() => ask(null)}
        onOpen={ask}
        onRemove={(field) =>
          put(place, setSdApiContractNodeAt(root, insideOf(root), removeSdApiContractProperty(holder, field)))
        }
      />
    );
  }
  function record(place: RecordPlace, name: string) {
    const nodes = contract ? (read(contract, place) as NodeRecord | undefined) : undefined;
    const ask = (field: string | null) =>
      edit(place, {
        name: field,
        node: field === null ? null : (nodes?.[field] ?? null),
        names: names(nodes),
      });
    return (
      <NodeList
        nodes={nodes}
        empty={text('empty.' + place.split('.')[1])}
        addLabel={text('request.add-entry')}
        readonly={readonly}
        dialog
        autoId={id(name)}
        onAdd={() => ask(null)}
        onOpen={ask}
        onRemove={(field) => nodes && put(place, sdApiContractRecordRemove(nodes, field))}
      />
    );
  }
  function body(place: 'req.body' | 'res.body', name: string, section: 'request' | 'response') {
    const present = !!contract && !!read(contract, place);
    return (
      <>
        {heading(section + '.body')}
        {present ? layer(place, name) : note('empty.body')}
        {!readonly && (
          <div>
            <SdButton
              type={present ? 'text' : 'light'}
              color={present ? 'error' : undefined}
              size="sm"
              prefixIcon={present ? <GlyphTrash2 /> : <GlyphPlus />}
              autoId={id(`${present ? 'remove' : 'add'}-${name}`)}
              title={text(`${section}.${present ? 'remove' : 'add'}-body`)}
              onClick={() => put(place, present ? undefined : createSdApiContractNode('object'))}
            />
          </div>
        )}
      </>
    );
  }

  if (!contract)
    return (
      <div className="sd-acb" data-autoid={autoId || undefined}>
        <div className="sd-acb__empty">
          <GlyphFileText />
          <div>{text('empty.contract')}</div>
          {!readonly && (
            <SdButton
              type="fill"
              color="primary"
              size="sm"
              prefixIcon={<GlyphPlus />}
              autoId={id('create')}
              title={text('create-contract')}
              onClick={() =>
                change({
                  contractVersion: SD_API_CONTRACT_VERSION,
                  code: '',
                  name: '',
                  input: { schema: { type: 'object', properties: {} } },
                  req: { method: 'GET', url: '' },
                  res: { status: 200 },
                  output: { schema: { type: 'object', properties: {} } },
                })
              }
            />
          )}
        </div>
      </div>
    );

  // A contract from outside can miss a whole layer. The builder shows it with what is wrong and repairs nothing.
  const { req, res, output } = contract as Partial<SdApiContract>;
  if (mode === 'view') {
    const facts = { code: contract.code, name: contract.name, method: req?.method, url: req?.url };
    return (
      <div className="sd-acb" data-autoid={autoId || undefined}>
        <dl className="sd-acb__facts">
          {Object.entries(facts).map(([key, value]) => (
            <div key={key}>
              <dt>{text((key === 'method' || key === 'url' ? 'request.' : 'contract.') + key)}</dt>
              <dd data-field={key}>{value || '--'}</dd>
            </div>
          ))}
        </dl>
        <DiagnosticList diagnostics={diagnostics} autoId={id('diagnostics')} />
        <SdCodeEditor language="json" viewed maxHeight="420px" ariaLabel={text('review.json')} model={json} />
      </div>
    );
  }

  const shownStatus = status && Object.is(status.value, res?.status) ? status.text : statusText(res?.status);
  const content: Record<Step, () => ReactNode> = {
    general: () => (
      <div className="sd-acb__grid">
        {(['code', 'name', 'description'] as const).map((key) => (
          <SdInput
            key={key}
            {...field}
            autoId={id(key)}
            label={text('contract.' + key)}
            model={contract[key] ?? ''}
            onModelChange={(value) => {
              const next = { ...contract, [key]: value ?? '' };
              if (key === 'description' && !value) delete next.description;
              change(next);
            }}
          />
        ))}
        <SdInput
          {...field}
          disabled
          autoId={id('version')}
          label={text('contract.version')}
          model={String(SD_API_CONTRACT_VERSION)}
        />
      </div>
    ),
    input: () => layer('input.schema', 'input'),
    request: () =>
      req ? (
        <>
          <div className="sd-acb__address">
            <SdSelect
              {...field}
              {...options}
              clearable={false}
              autoId={id('method')}
              label={text('request.method')}
              items={SD_API_CONTRACT_HTTP_METHODS.map((method) => ({ value: method, label: method }))}
              model={req.method}
              onModelChange={(value) => put('req.method', value as SdApiContractHttpMethod)}
            />
            <SdInput
              {...field}
              autoId={id('url')}
              label={text('request.url')}
              placeholder={'${env.baseUrl}/products/{id}'}
              model={req.url}
              onModelChange={(value) => put('req.url', value ?? '')}
            />
          </div>
          {heading('request.path')}
          {record('req.path', 'path')}
          {heading('request.query')}
          {record('req.query', 'query')}
          {heading('request.headers')}
          {record('req.headers', 'headers')}
          {body('req.body', 'body', 'request')}
        </>
      ) : (
        note('empty.section')
      ),
    response: () =>
      res ? (
        <>
          <SdInput
            {...field}
            autoId={id('status')}
            label={text('response.status')}
            helperText={text('response.status-hint')}
            model={shownStatus}
            onModelChange={(value) => {
              const next = statusOf(value ?? '');
              // The text stays as it is typed, with its commas.
              setStatus({ text: value ?? '', value: next });
              put('res.status', next);
            }}
          />
          {heading('response.headers')}
          {record('res.headers', 'res-headers')}
          {body('res.body', 'res-body', 'response')}
        </>
      ) : (
        note('empty.section')
      ),
    output: () => {
      if (!output?.schema) return note('empty.section');
      const fields = res ? listSdApiContractResponseFields(res) : [];
      const leaves = listSdApiContractSchemaFields(output.schema).filter(({ leaf }) => leaf);
      return (
        <>
          {!readonly && !!fields.length && (
            <div className="sd-acb__adopt">
              <SdSelect
                {...field}
                {...options}
                autoId={id('use-response')}
                label={text('output.use-response')}
                items={fields.map(({ path, type }) => ({ value: path, label: `${path} — ${type}` }))}
                model={null}
                onModelChange={(value) => {
                  if (typeof value !== 'string' || !res) return;
                  const path = value.split('.');
                  const found = resolveSdApiContractResponsePath(res, path);
                  if (found)
                    put(
                      'output.schema',
                      found.node
                        ? adopt(found.node, path)
                        : { type: found.type, source: formatSdApiContractExpression('res', path) },
                    );
                }}
              />
            </div>
          )}
          {layer('output.schema', 'output')}
          {heading('output.fields')}
          {leaves.length ? (
            <ul className="sd-acb__leaves" data-autoid={id('output-fields')}>
              {leaves.map(({ path, type, required }) => (
                <li key={path}>
                  <code>{path}</code>
                  <b>{type}</b>
                  {required === true && <span>{text('field.required')}</span>}
                </li>
              ))}
            </ul>
          ) : (
            note('output.no-fields')
          )}
        </>
      );
    },
    review: () => (
      <>
        <DiagnosticList
          diagnostics={diagnostics}
          autoId={id('diagnostics')}
          onOpen={({ path }) => {
            const next = stepOf(path);
            goTo(next);
            stepButtons.current?.querySelector<HTMLElement>(`[data-step='${next}']`)?.focus();
          }}
        />
        {heading('review.json')}
        <div
          onPaste={() => {
            pasted.current = true;
          }}
          onBlur={() => setTyping((current) => (current.broken ? current : { broken: false }))}
        >
          <SdCodeEditor
            language="json"
            maxHeight="480px"
            viewed={readonly}
            ariaLabel={text('review.json')}
            autoId={id('json')}
            // While the author types, the text stays theirs. It gets its order when they leave or paste.
            model={typing.keep?.contract === contract ? typing.keep.value : json}
            onModelChange={readJson}
          />
        </div>
      </>
    ),
  };
  return (
    <div className="sd-acb" data-autoid={autoId || undefined}>
      <nav ref={stepButtons} className="sd-acb__steps" aria-label={text('steps')}>
        {steps.map((key, index) => (
          <button
            key={key}
            type="button"
            data-step={key}
            aria-current={key === step ? 'step' : undefined}
            data-autoid={id('step-' + key)}
            onClick={() => goTo(key)}
          >
            <span>{index + 1}</span>
            <span className="sd-acb__step-name">{text('step.' + key)}</span>
          </button>
        ))}
      </nav>
      <div className="sd-acb__step" data-step={step}>
        {content[step]()}
      </div>
      {/* Outside the steps: changing the step must not throw away an open draft. */}
      {edited && (
        <NodeDrawer
          key={edited.key}
          request={edited.request}
          open={open}
          mapped={edited.place !== 'input.schema'}
          // Time on the wire is text already. Only the frontend has a format for it.
          transforms={edited.place === 'input.schema' || edited.place === 'output.schema'}
          suggestions={edited.place.startsWith('req') ? suggestions.request : suggestions.output}
          autoId={id('node-drawer')}
          onOpenChange={setOpen}
          onSave={save}
          onClosed={() => setEdited(undefined)}
        />
      )}
    </div>
  );
}
