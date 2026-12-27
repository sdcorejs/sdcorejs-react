// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/form-builder and components/configure-validation), MIT.
import type { Filter } from '@sdcorejs/utils/models';
import { useState } from 'react';
import { SdInput } from '../../../../forms/input/index.js';
import { useSdForm } from '../../../../forms/models/index.js';
import { useSdConfirm } from '../../../../services/confirm/index.js';
import { SdButton, SdButtonItem } from '../../../button/index.js';
import { GlyphPlus, GlyphSave } from '../../../icon/src/lucide.js';
import { SdModal } from '../../../modal/index.js';
import { useFormGeneric } from '../configurations/form-generic.configuration.js';
import { SD_FORM_GENERIC_RESERVED_KEYS } from '../models/form-generic-schema.js';
import type {
  SdFormGenericAlert,
  SdFormGenericValidation,
  SdFormGenericVariable,
} from '../models/form-generic-schema.model.js';
import { sdIsEmptyFilter } from '../rules/form-generic-filter.js';
import { sdFindKeyReferences } from '../rules/form-generic-references.js';
import { Expression } from './expression.js';
import { Pick } from './pick.js';
import { RemoveRow, RowsDialog } from './rows-dialog.js';
import { useBuilder, useBuilderText } from './state/builder-context.js';
import { cloneJson, collectKeys, SD_FORM_BUILDER_KEY_PATTERN } from './state/builder-document.js';

/** A dialog that is open from the start. `onClosed` comes when it is gone from the screen. */
function useOpenDialog(onClosed: () => void) {
  const [open, onOpenChange] = useState(true);
  return { open, onOpenChange, onClosed };
}

interface DraftVariable {
  readonly id: number;
  readonly key: string;
  readonly label: string;
  /** The variable it edits. Its other properties stay. */
  readonly source?: SdFormGenericVariable;
}
/** The variables of the form. A new key changes the references to it too. */
export function VariablesDialog({ onClosed }: { onClosed: () => void }) {
  const { store } = useBuilder();
  const { tx } = useBuilderText();
  const confirm = useSdConfirm();
  const dialog = useOpenDialog(onClosed);
  const [rows, setRows] = useState<readonly DraftVariable[]>(() =>
    store.doc.variables.map((source, id) => ({
      id,
      key: source.key ?? '',
      label: source.label ?? '',
      source,
    })),
  );
  const taken = collectKeys({ ...store.doc, variables: [] });
  const errorOf = ({ id, key }: DraftVariable) => {
    const name = key.trim();
    if (!name) return tx('key.empty');
    if (!SD_FORM_BUILDER_KEY_PATTERN.test(name)) return tx('key.invalid');
    if (SD_FORM_GENERIC_RESERVED_KEYS.has(name)) return tx('key.reserved');
    if (rows.some((row) => row.id !== id && row.key.trim() === name)) return tx('variable.duplicate');
    return taken.has(name) ? tx('variable.conflict') : '';
  };
  const patch = (id: number, part: Partial<DraftVariable>) =>
    setRows((now) => now.map((row) => (row.id === id ? { ...row, ...part } : row)));

  async function save() {
    // A condition or parameter that uses a variable without which it no longer works.
    const lost = store.doc.variables
      .filter((variable) => variable.key && !rows.some(({ source }) => source === variable))
      .map(({ key, label }) => ({
        label: label || key,
        count: sdFindKeyReferences(store.schema(), key).length,
      }))
      .filter(({ count }) => count > 0);
    if (lost.length) {
      const text = tx('confirm.delete-referenced', {
        label: lost.map(({ label }) => label).join(', '),
        count: lost.reduce((sum, { count }) => sum + count, 0),
      });
      try {
        await confirm.confirm(text, {
          title: tx('confirm.delete-title'),
          yesTitle: tx('delete'),
          noTitle: tx('cancel'),
          yesButtonColor: 'error',
        });
      } catch {
        return;
      }
    }
    store.saveVariables(rows.map(({ source, key, label }) => ({ source, key: key.trim(), label })));
    dialog.onOpenChange(false);
  }

  return (
    <RowsDialog
      title={tx('config-variable')}
      width="720px"
      hint={tx('variables-hint')}
      empty={tx('no-variable')}
      dialog={dialog}
      invalid={rows.some(errorOf)}
      add={tx('add-variable')}
      onAdd={() =>
        setRows((now) => [...now, { id: Math.max(-1, ...now.map(({ id }) => id)) + 1, key: '', label: '' }])
      }
      onAccept={() => void save()}
    >
      {rows.map((row) => (
        <div key={row.id} className="sd-form-builder__fill">
          <SdInput
            size="sm"
            label={tx('field-key')}
            model={row.key}
            inlineError={errorOf(row) || undefined}
            onModelChange={(key) => patch(row.id, { key: key ?? '' })}
          />
          <SdInput
            size="sm"
            label={tx('display-label')}
            model={row.label}
            onModelChange={(label) => patch(row.id, { label: label ?? '' })}
          />
          <RemoveRow
            name={row.label || row.key}
            onRemove={() => setRows((now) => now.filter(({ id }) => id !== row.id))}
          />
        </div>
      ))}
    </RowsDialog>
  );
}

/** A check that is being written. One without its condition or function goes when the dialog is saved. */
interface DraftCheck {
  readonly id: number;
  readonly type: SdFormGenericValidation['type'];
  readonly alert: SdFormGenericAlert;
  readonly filter?: Filter;
  readonly message?: string;
  readonly validator?: string;
}
const unnamed = ({ type, filter, message }: DraftCheck) =>
  type === 'filter' && !sdIsEmptyFilter(filter) && !message?.trim();

/** The checks of the whole form: a condition with its message, or a function of the application. */
export function ValidationsDialog({ onClosed }: { onClosed: () => void }) {
  const { store } = useBuilder();
  const { tx } = useBuilderText();
  const { service } = useFormGeneric();
  const dialog = useOpenDialog(onClosed);
  const form = useSdForm();
  const [checks, setChecks] = useState<readonly DraftCheck[]>(() =>
    cloneJson(store.doc.validations).map((check, id) => ({ ...check, id })),
  );
  const patch = (id: number, part: Partial<DraftCheck>) =>
    setChecks((now) => now.map((check) => (check.id === id ? { ...check, ...part } : check)));
  const add = (type: DraftCheck['type']) =>
    setChecks((now) => [...now, { id: Math.max(-1, ...now.map(({ id }) => id)) + 1, type, alert: 'error' }]);

  function save() {
    // Such a check would stop the form without a word.
    if (checks.some(unnamed)) return form.markAllAsTouched();
    const complete = checks.filter(({ type, filter, validator }) =>
      type === 'filter' ? !sdIsEmptyFilter(filter) : !!validator,
    );
    store.setValidations(
      complete.map((check) => {
        const parts = Object.entries(cloneJson(check)).filter(([name]) => name !== 'id');
        return Object.fromEntries(parts) as unknown as SdFormGenericValidation;
      }),
    );
    dialog.onOpenChange(false);
  }

  return (
    <SdModal
      {...dialog}
      title={tx('config-validation-error-warning')}
      width="800px"
      footer={
        <SdButton type="fill" color="primary" prefixIcon={<GlyphSave />} title={tx('save')} onClick={save} />
      }
    >
      <div className="sd-form-builder__rows">
        {checks.map((check, index) => (
          <div
            key={check.id}
            className="sd-form-builder__check"
            role="group"
            aria-label={check.message || `${tx('form-validations')} ${index + 1}`}
          >
            <div className="sd-form-builder__check-head">
              <Pick<SdFormGenericAlert>
                label={tx('message-type')}
                items={(['error', 'warning'] as const).map((value) => ({
                  value,
                  display: tx(`alert.${value}`),
                }))}
                model={check.alert}
                onPick={(alert) => {
                  if (alert) patch(check.id, { alert });
                }}
              />
              {check.type === 'filter' ? (
                <SdInput
                  size="sm"
                  form={form}
                  label={tx('message-display')}
                  model={check.message}
                  inlineError={unnamed(check) ? tx('text.required') : undefined}
                  onModelChange={(message) => patch(check.id, { message: message ?? '' })}
                />
              ) : (
                <Pick
                  label={tx('available-methods')}
                  items={service.validators.map(({ id, label }) => ({ value: id, display: label || id }))}
                  model={check.validator || null}
                  onPick={(validator) => patch(check.id, { validator: validator ?? '' })}
                />
              )}
              <RemoveRow
                name={check.message ?? ''}
                onRemove={() => setChecks((now) => now.filter(({ id }) => id !== check.id))}
              />
            </div>
            {check.type === 'filter' && (
              <Expression
                label={tx('condition-expression')}
                filter={check.filter}
                onChange={(filter) => patch(check.id, { filter })}
              />
            )}
          </div>
        ))}
        {!checks.length && <div className="sd-form-builder__rows-none">{tx('no-validation')}</div>}
        <div>
          <SdButton type="text" color="primary" prefixIcon={<GlyphPlus />} title={tx('add-validation')}>
            <SdButtonItem onClick={() => add('filter')}>{tx('expression')}</SdButtonItem>
            <SdButtonItem onClick={() => add('function')}>{tx('available-methods')}</SdButtonItem>
          </SdButton>
        </div>
      </div>
    </SdModal>
  );
}

export function ShortcutsDialog({ onClosed }: { onClosed: () => void }) {
  const { tx } = useBuilderText();
  const dialog = useOpenDialog(onClosed);
  /** The ways to do it, and the keys of each. */
  const shortcuts: readonly (readonly [string, ...string[]])[] = [
    [tx('undo'), 'Ctrl Z'],
    [tx('redo'), 'Ctrl Y', 'Ctrl Shift Z'],
    [tx('shortcut.select'), 'Enter', 'Space'],
    [tx('shortcut.move'), 'Alt ↑', 'Alt ↓'],
    [tx('duplicate'), 'Ctrl D'],
    [tx('delete'), 'Delete'],
    [tx('shortcut.escape'), 'Esc'],
  ];
  return (
    <SdModal {...dialog} title={tx('shortcuts')} width="560px">
      <div className="sd-form-builder__shortcuts" role="list">
        {shortcuts.map(([text, ...ways]) => (
          <div key={text} role="listitem">
            <span>
              {ways.map((way, index) => (
                <span key={way}>
                  {index > 0 && ' / '}
                  {way.split(' ').map((key, at) => (
                    <span key={key}>
                      {at > 0 && ' + '}
                      <kbd>{key}</kbd>
                    </span>
                  ))}
                </span>
              ))}
            </span>{' '}
            <span>{text}</span>
          </div>
        ))}
      </div>
    </SdModal>
  );
}
