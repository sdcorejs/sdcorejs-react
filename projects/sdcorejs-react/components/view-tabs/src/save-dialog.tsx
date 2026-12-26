// Adapted from SDCoreJS Angular v19 at 085d4788d (components/view-tabs/src/view-tabs-save-dialog.component.ts), MIT.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { SdCheckbox } from '../../../forms/checkbox/index.js';
import { SdInput, type SdInputRef } from '../../../forms/input/index.js';
import { SdRadio } from '../../../forms/radio/index.js';
import { SdButton } from '../../button/index.js';
import { SdInform } from '../../inform/index.js';
import { SdModal } from '../../modal/index.js';
import type { SdViewTabShareScope } from './view-tabs.model.js';

/** `shareScopeId: null` keeps the view private. */
export interface ViewDraft {
  readonly name: string;
  readonly shareScopeId: string | null;
  readonly default: boolean;
}
export type SaveResult = 'saved' | 'name-taken' | 'error';

/** Radio value of "Only me". It never reaches the store. */
const own = 'sd-view-tabs:private';

interface SaveDialogProps {
  open: boolean;
  autoId?: string;
  shareScopes: readonly SdViewTabShareScope[];
  /** Names in use, in any case. */
  taken: readonly string[];
  save: (draft: ViewDraft) => Promise<SaveResult>;
  close: () => void;
  onClosed: () => void;
}

/** "Save as new". The owner saves and tells the result. */
export function SaveDialog({ open, autoId, shareScopes, taken, save, close, onClosed }: SaveDialogProps) {
  const { t } = useSdI18n();
  const input = useRef<SdInputRef>(null);
  const form = useRef<HTMLFormElement>(null);
  const [first] = useState(() => ({
    get current() {
      return form.current?.querySelector('input') ?? null;
    },
  }));
  const [name, rename] = useState('');
  const [scope, share] = useState(own);
  const [isDefault, makeDefault] = useState(false);
  const [submitted, submit] = useState(false);
  const [saving, wait] = useState(false);
  /** The store knows this name already, in lower case. */
  const [refused, refuse] = useState<string>();
  const [failed, fail] = useState<string>();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const typed = name.trim();
  const lower = typed.toLocaleLowerCase();
  const error = !typed
    ? t('core.component.view-tabs.dialog.name-required')
    : refused === lower || taken.some((label) => label.trim().toLocaleLowerCase() === lower)
      ? t('core.component.view-tabs.dialog.name-taken', { name: typed })
      : undefined;
  async function send(event?: FormEvent) {
    event?.preventDefault();
    if (saving || !open) return;
    submit(true);
    input.current?.formControl.markAsTouched();
    if (error) {
      input.current?.focus();
      return;
    }
    wait(true);
    fail(undefined);
    let result: SaveResult;
    try {
      result = await save({ name: typed, shareScopeId: scope === own ? null : scope, default: isDefault });
    } catch {
      result = 'error';
    }
    if (!mounted.current) return;
    wait(false);
    if (result === 'saved') close();
    else if (result === 'error') fail(t('core.component.view-tabs.save-error', { name: typed }));
    else {
      refuse(lower);
      input.current?.focus();
    }
  }
  return (
    <SdModal
      open={open}
      onOpenChange={(next) => !next && close()}
      onClosed={onClosed}
      title={t('core.component.view-tabs.dialog.title')}
      width="480px"
      initialFocusRef={first}
      enableBackdropClose
      footer={
        <>
          <SdButton
            type="text"
            title={t('core.common.cancel')}
            autoId={autoId && autoId + '-dialog-cancel'}
            onClick={close}
          />
          <SdButton
            type="fill"
            color="primary"
            title={t('core.component.view-tabs.save')}
            loading={saving}
            autoId={autoId && autoId + '-dialog-submit'}
            onClick={() => void send()}
          />
        </>
      }
    >
      <form
        ref={form}
        className="sd-view-tabs-dialog"
        noValidate
        data-autoid={autoId && 'components-' + autoId + '-dialog'}
        onSubmit={(event) => void send(event)}
      >
        {failed && <SdInform error description={failed} autoId={autoId && autoId + '-dialog-error'} />}
        <SdInput
          ref={input}
          label={t('core.component.view-tabs.dialog.name')}
          model={name}
          maxlength={120}
          inlineError={submitted ? error : undefined}
          onModelChange={(next) => {
            rename(next ?? '');
            fail(undefined);
          }}
        />
        {shareScopes.length > 0 && (
          <SdRadio
            display="column"
            valueField="id"
            displayField="label"
            label={t('core.component.view-tabs.dialog.scope')}
            items={[{ id: own, label: t('core.component.view-tabs.dialog.scope-private') }, ...shareScopes]}
            model={scope}
            onModelChange={(next) => share(typeof next === 'string' && next ? next : own)}
          />
        )}
        <SdCheckbox
          label={t('core.component.view-tabs.dialog.default')}
          model={isDefault}
          onModelChange={(next) => makeDefault(!!next)}
        />
      </form>
    </SdModal>
  );
}
