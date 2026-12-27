// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/components/attribute-selection), MIT.
import { SdInput } from '../../../../forms/input/index.js';
import type {
  SdFormGenericFill,
  SdFormGenericParam,
  SdFormGenericValueRef,
} from '../models/form-generic-field.model.js';
import { useEditDialog } from './dialog.js';
import { Pick } from './pick.js';
import { RemoveRow, RowsDialog } from './rows-dialog.js';
import { useBuilderText, useBuilderValue } from './state/builder-context.js';
import { valueFieldsOf } from './state/builder-query.js';
import { fillRows, paramRows, referenceLabels } from './state/mapping-summary.js';
import { MappingBox } from './value-box.js';

type Source = 'field' | 'variable' | 'value';
interface DraftParam {
  readonly name: string;
  readonly source: Source;
  readonly ref: string;
  /** Declared by the application: its name cannot change and it cannot be removed. */
  readonly fixed: boolean;
  readonly required?: boolean;
  /** The value before editing. When it stays, a constant keeps its type (number, boolean). */
  readonly original?: SdFormGenericValueRef;
}
const sourceOf = (ref: SdFormGenericValueRef | undefined): Source =>
  !ref || 'field' in ref ? 'field' : 'variable' in ref ? 'variable' : 'value';
const refText = (ref: SdFormGenericValueRef | undefined): string =>
  !ref ? '' : 'field' in ref ? ref.field : 'variable' in ref ? ref.variable : String(ref.value ?? '');

function toValueRef({ ref, source, original }: DraftParam): SdFormGenericValueRef | undefined {
  if (ref === '') return undefined;
  if (original && sourceOf(original) === source && refText(original) === ref) return original;
  return source === 'field' ? { field: ref } : source === 'variable' ? { variable: ref } : { value: ref };
}
/** Without the rows that miss a name or a value. Of two with one name the first stays. */
function paramsOf(draft: readonly DraftParam[]): SdFormGenericParam[] {
  const params: SdFormGenericParam[] = [];
  for (const row of draft) {
    const name = row.name.trim();
    const value = toValueRef(row);
    if (name && value && !params.some((param) => param.name === name)) params.push({ name, value });
  }
  return params;
}

/**
 * Parameters with a value each: that of a field, of a variable or a constant. With `definitions` the application declares
 * their names. One in the schema that is no longer declared stays, and can be removed.
 */
export function Params({
  label,
  title,
  definitions = [],
  params = [],
  onChange,
}: {
  label: string;
  title?: string;
  definitions?: readonly { name: string; label: string; required?: boolean }[];
  params?: readonly SdFormGenericParam[];
  onChange: (params: SdFormGenericParam[]) => void;
}) {
  const { tx } = useBuilderText();
  const elements = useBuilderValue((s) => s.allElements());
  const variables = useBuilderValue((s) => s.doc.variables);
  const dialog = useEditDialog<readonly DraftParam[]>();
  const { data: draft } = dialog;
  const nameOf = (name: string) => definitions.find((item) => item.name === name)?.label || name;
  const rows = paramRows(params, referenceLabels(elements, variables), nameOf, tx('variable.prefix'));

  function edit() {
    const draftOf = (param: SdFormGenericParam, fixed: boolean, required?: boolean): DraftParam => ({
      name: param.name,
      source: sourceOf(param.value),
      ref: refText(param.value),
      fixed,
      required,
      original: param.value,
    });
    const declared = definitions.map(({ name, required }): DraftParam => {
      const set = params.find((param) => param.name === name);
      return set ? draftOf(set, true, required) : { name, source: 'field', ref: '', fixed: true, required };
    });
    const rest = params.filter(({ name }) => !definitions.some((item) => item.name === name));
    dialog.show([...declared, ...rest.map((param) => draftOf(param, false))]);
  }
  function editor(row: DraftParam, index: number) {
    const patch = (part: Partial<DraftParam>) =>
      dialog.change(draft!.map((other, at) => (at === index ? { ...other, ...part } : other)));
    const choices =
      row.source === 'field'
        ? valueFieldsOf(elements).map((field) => ({ value: field.key!, display: field.label || field.key! }))
        : variables.map((variable) => ({ value: variable.key, display: variable.label || variable.key }));
    return (
      <div
        key={index}
        className="sd-form-builder__param"
        role="group"
        aria-label={nameOf(row.name) || undefined}
      >
        {row.fixed ? (
          <div className="sd-form-builder__param-name">
            <span>
              {nameOf(row.name)}
              {row.required && <span className="sd-form-builder__required"> *</span>}
            </span>
            <code>{row.name}</code>
          </div>
        ) : (
          <SdInput
            size="sm"
            label={tx('parameter-name')}
            model={row.name}
            onModelChange={(name) => patch({ name: name ?? '' })}
          />
        )}
        <Pick<Source>
          label={tx('value-ref.source')}
          items={(['field', 'variable', 'value'] as const).map((value) => ({
            value,
            display: tx(`value-ref.${value}`),
          }))}
          model={row.source}
          onPick={(source) => {
            if (source && source !== row.source) patch({ source, ref: '' });
          }}
        />
        {row.source === 'value' ? (
          <SdInput
            size="sm"
            label={tx('value-ref.value')}
            model={row.ref}
            onModelChange={(ref) => patch({ ref: ref ?? '' })}
          />
        ) : (
          <Pick
            key={row.source}
            clearable
            label={tx(`value-ref.${row.source}`)}
            items={choices}
            model={row.ref || null}
            onPick={(ref) => patch({ ref: ref ?? '' })}
          />
        )}
        <RemoveRow
          name={row.name}
          onRemove={row.fixed ? undefined : () => dialog.change(draft!.filter((_, at) => at !== index))}
        />
      </div>
    );
  }

  return (
    <>
      <MappingBox label={label} rows={rows} onEdit={edit} />
      {draft && (
        <RowsDialog
          title={title ?? tx('set-query-value')}
          width="640px"
          dialog={dialog.props}
          onAdd={
            definitions.length
              ? undefined
              : () => dialog.change([...draft, { name: '', source: 'field', ref: '', fixed: false }])
          }
          onAccept={() => {
            onChange(paramsOf(draft));
            dialog.close();
          }}
        >
          {draft.map(editor)}
        </RowsDialog>
      )}
    </>
  );
}

/**
 * What a chosen catalog item writes into other fields: `item.data[from]` goes into `field`. The application can declare the
 * properties (`catalog.fields`), else their names are typed.
 */
export function Fill({
  label,
  properties = [],
  own,
  fill = [],
  onChange,
}: {
  label: string;
  properties?: readonly { name: string; label: string }[];
  /** The key of the field itself. It is no target. */
  own: string | undefined;
  fill?: readonly SdFormGenericFill[];
  onChange: (fill: SdFormGenericFill[]) => void;
}) {
  const { tx } = useBuilderText();
  const elements = useBuilderValue((s) => s.allElements());
  const dialog = useEditDialog<readonly SdFormGenericFill[]>();
  const { data: draft } = dialog;
  const fromLabel = (from: string) => properties.find(({ name }) => name === from)?.label || from;
  const targets = valueFieldsOf(elements)
    .filter(({ key }) => key !== own)
    .map((field) => ({ value: field.key!, display: field.label || field.key! }));

  function accept() {
    const next: SdFormGenericFill[] = [];
    for (const row of draft!) {
      const field = row.field.trim();
      const from = row.from.trim();
      if (field && from && !next.some((item) => item.field === field)) next.push({ field, from });
    }
    onChange(next);
    dialog.close();
  }
  function editor(row: SdFormGenericFill, index: number) {
    const patch = (part: Partial<SdFormGenericFill>) =>
      dialog.change(draft!.map((other, at) => (at === index ? { ...other, ...part } : other)));
    return (
      <div key={index} className="sd-form-builder__fill">
        <Pick
          clearable
          label={tx('target-field')}
          items={targets}
          model={row.field || null}
          onPick={(field) => patch({ field: field ?? '' })}
        />
        {properties.length ? (
          <Pick
            clearable
            label={tx('target-value')}
            items={properties.map(({ name }) => ({ value: name, display: fromLabel(name) }))}
            model={row.from || null}
            onPick={(from) => patch({ from: from ?? '' })}
          />
        ) : (
          <SdInput
            size="sm"
            label={tx('target-value')}
            model={row.from}
            onModelChange={(from) => patch({ from: from ?? '' })}
          />
        )}
        <RemoveRow
          name={targets.find(({ value }) => value === row.field)?.display ?? row.field}
          onRemove={() => dialog.change(draft!.filter((_, at) => at !== index))}
        />
      </div>
    );
  }

  return (
    <>
      <MappingBox
        label={label}
        rows={fillRows(fill, referenceLabels(elements, []), fromLabel)}
        onEdit={() => dialog.show(fill.map(({ field, from }) => ({ field, from })))}
      />
      {draft && (
        <RowsDialog
          title={tx('set-on-change-assign')}
          width="560px"
          dialog={dialog.props}
          onAdd={() => dialog.change([...draft, { field: '', from: '' }])}
          onAccept={accept}
        >
          {draft.map(editor)}
        </RowsDialog>
      )}
    </>
  );
}
