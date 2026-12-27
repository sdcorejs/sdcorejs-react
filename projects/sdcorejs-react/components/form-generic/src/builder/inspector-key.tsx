// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/inspector/inspector), MIT.
import { useState } from 'react';
import { useSdI18n } from '../../../../core/index.js';
import { SdInput } from '../../../../forms/input/index.js';
import { useSdConfirm } from '../../../../services/confirm/index.js';
import { SdButton } from '../../../button/index.js';
import { SdInform } from '../../../inform/index.js';
import { useFormGeneric } from '../configurations/form-generic.configuration.js';
import { SD_FORM_GENERIC_RESERVED_KEYS } from '../models/form-generic-schema.js';
import { Section, Warning } from './inspector-fields.js';
import { Pick } from './pick.js';
import { useBuilder, useBuilderText } from './state/builder-context.js';
import {
  cloneJson,
  collectKeys,
  randomKey,
  SD_FORM_BUILDER_KEY_PATTERN,
  type BuilderItem,
} from './state/builder-document.js';
import { shapeOf } from './state/builder-edit.js';
import { itemLabel, paletteIdOf } from './state/builder-palette.js';

/** Stands around a key in a text, to show the key as code. */
const MARK = '\u0002';
const mark = (key: string) => MARK + key + MARK;

/**
 * Asks before a field gets another key, and says what follows: which references change with it, which the user has to
 * change, and that saved data stays under the old key.
 */
function useKeyQuestion() {
  const { store } = useBuilder();
  const { t, tx } = useBuilderText();
  const { t: text } = useSdI18n();
  const confirm = useSdConfirm();
  return async (item: BuilderItem, to: string): Promise<boolean> => {
    const from = shapeOf(item).key ?? '';
    const label = itemLabel(item, t);
    const references = store.dependentsOf(item.id);
    const structured = references.filter(({ kind }) => kind === 'structured').length;
    const manual = references.length - structured;
    const lines = [
      from
        ? tx('key.confirm', { label, from: mark(from), to: mark(to) })
        : tx('key.confirm-set', { label, to: mark(to) }),
      structured && tx('key.confirm-references', { count: structured }),
      manual && tx('key.confirm-manual', { count: manual }),
      from && tx('key.confirm-data'),
    ];
    const message = lines.map(
      (line, index) =>
        !!line && (
          <div key={index}>
            {line.split(MARK).map((part, at) => (at % 2 ? <code key={at}>{part}</code> : part))}
          </div>
        ),
    );
    try {
      await confirm.confirm(<div className="sd-form-builder__question">{message}</div>, {
        title: tx('key.confirm-title'),
        yesTitle: text('core.confirm.yes-short'),
        noTitle: text('core.confirm.no-short'),
      });
    } catch {
      return false;
    }
    // The question takes time. Meanwhile the owner can bring another schema.
    const now = store.index().get(item.id)?.item;
    return !!now && (shapeOf(now).key ?? '') === from && !collectKeys(store.doc, item.id).has(to);
  };
}

/** Ready-made fields of the application. One brings its settings and, when the user agrees, its key. */
export function Templates({ item }: { item: BuilderItem }) {
  const { store } = useBuilder();
  const { tx } = useBuilderText();
  const { service } = useFormGeneric();
  const ask = useKeyQuestion();
  const templates = service.templates.filter(({ field }) => field?.type === item.type);
  if (!templates.length) return null;
  const from = shapeOf(item).key;

  async function apply(id: string | null) {
    const field = templates.find((template) => template.id === id)?.field;
    if (!field) return;
    const free = !!field.key && field.key !== from && !collectKeys(store.doc, item.id).has(field.key);
    const renamed = free && (!from || (await ask(item, field.key)));
    if (!store.index().has(item.id)) return;
    store.applyTemplate(
      item.id,
      (current) => {
        const { key, layout } = shapeOf(current);
        const next = { ...cloneJson(field), id: item.id, key: renamed && !from ? field.key : key };
        return { ...next, ...(layout && { layout }) } as BuilderItem;
      },
      renamed && from ? field.key : null,
    );
  }
  return (
    <Pick
      label={tx('template-data')}
      items={templates.map(({ id, label }) => ({ value: id, display: label || id }))}
      // The schema does not say which one it came from. The key does.
      model={from ? templates.find(({ field }) => field.key === from)?.id : null}
      onPick={(id) => void apply(id)}
    />
  );
}

/** The key of a field. A new label leaves it alone. A new key waits for a button and a question. */
export function KeyEditor({ item }: { item: BuilderItem }) {
  const { store } = useBuilder();
  const { tx } = useBuilderText();
  const ask = useKeyQuestion();
  const key = shapeOf(item).key ?? '';
  const [draft, setDraft] = useState<{ base: string; text: string }>();
  /** What the last change did, while that key is still there. */
  const [done, setDone] = useState<{ key: string; text: string }>();
  if (draft && draft.base !== key) setDraft(undefined);
  const text = draft?.base === key ? draft.text : key;
  const to = text.trim();

  const error = !to
    ? tx('key.empty')
    : to === key
      ? ''
      : !SD_FORM_BUILDER_KEY_PATTERN.test(to)
        ? tx('key.invalid')
        : SD_FORM_GENERIC_RESERVED_KEYS.has(to)
          ? tx('key.reserved')
          : collectKeys(store.doc, item.id).has(to)
            ? tx('key.duplicate')
            : '';
  const html = item.type === 'html';
  const setKey = (next: string) =>
    store.update(item.id, (current) => ({ ...current, key: next }) as BuilderItem);

  async function apply() {
    if (error || to === key || !(await ask(item, to))) return;
    // Content can have no key, and then nothing refers to it.
    const count = key ? store.renameKey(item.id, to) : 0;
    if (count < 0) return;
    if (!key) setKey(to);
    setDone({
      key: to,
      text: count ? tx('key.renamed-references', { key: to, count }) : tx('key.renamed', { key: to }),
    });
  }

  // Content needs no key.
  if (html && !key) return null;
  return (
    <Section title={tx('advanced')}>
      <div className="sd-form-builder__inline">
        <SdInput
          size="sm"
          label={tx('key.label')}
          model={text}
          inlineError={error || undefined}
          onModelChange={(next) => setDraft({ base: key, text: next ?? '' })}
          onKeyupEnter={() => void apply()}
        />
        <SdButton
          type="outline"
          color="primary"
          size="sm"
          title={tx('key.apply')}
          disabled={!!error || to === key}
          onClick={() => void apply()}
        />
      </div>
      {!key && (
        <Warning text={tx('key.missing')}>
          <SdButton
            type="text"
            color="primary"
            size="sm"
            title={tx('key.generate')}
            onClick={() => setKey(randomKey(paletteIdOf(item), collectKeys(store.doc, item.id)))}
          />
        </Warning>
      )}
      {done?.key === key && !!key && (
        <SdInform
          key={done.text}
          type="tip"
          success
          live
          closable
          description={done.text}
          onClosed={() => setDone(undefined)}
        />
      )}
    </Section>
  );
}
