// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/inspector/options-editor), MIT.
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { GlyphGripVertical, GlyphPlus, GlyphX } from '../../../icon/src/lucide.js';
import { useReorder } from '../../../table/src/use-reorder.js';
import type { SdFormGenericOption } from '../models/form-generic-field.model.js';
import { useBuilderText } from './state/builder-context.js';

/** The values that more than one option has. A select or radio cannot tell those options apart. */
function duplicatesOf(options: readonly SdFormGenericOption[]): ReadonlySet<string> {
  const seen = new Set<string>();
  const twice = new Set<string>();
  for (const { value } of options) (seen.has(String(value)) ? twice : seen).add(String(value));
  return twice;
}

/**
 * A fixed list of options: value and label, add, remove, and reorder with the handle or ↑ and ↓ on it. Every change gives
 * a new list. Other properties of an option, such as `disabled`, stay.
 */
export function OptionsEditor({
  options,
  onChange,
}: {
  options: readonly SdFormGenericOption[];
  /** `part` names the text that is being typed, so all of it is one step to undo. */
  onChange: (options: SdFormGenericOption[], part?: string) => void;
}) {
  const { tx } = useBuilderText();
  const list = useRef<HTMLDivElement>(null);
  /** The places while a row is held. */
  const [order, setOrder] = useState<readonly string[]>();
  const places = options.map((_, index) => String(index));
  const shown = order?.length === options.length ? order : places;
  const duplicates = duplicatesOf(options);

  /** The handle that gets the focus when the rows have their new places. */
  const next = useRef<number>(undefined);
  useLayoutEffect(() => {
    if (next.current === undefined) return;
    list.current?.querySelectorAll<HTMLElement>('.sd-form-builder__option-grip')[next.current]?.focus();
    next.current = undefined;
  });
  function commit(after: readonly string[], to: number) {
    setOrder(undefined);
    if (after.every((place, index) => place === String(index))) return;
    next.current = to;
    onChange(after.map((place) => options[Number(place)]!));
  }
  const { held, message, handle } = useReorder({
    list,
    keys: shown,
    label: (place) => options[Number(place)]?.label || (options[Number(place)]?.value ?? ''),
    order: setOrder,
    onDrop: (place, _, after) => commit(after, after.indexOf(place)),
    onCancel: () => setOrder(undefined),
  });
  function step(event: KeyboardEvent, index: number) {
    const by = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!by || held) return false;
    event.preventDefault();
    const to = index + by;
    if (to < 0 || to >= options.length) return true;
    const after = [...places];
    after.splice(to, 0, ...after.splice(index, 1));
    commit(after, to);
    return true;
  }
  const edit = (place: number, part: 'value' | 'label', text: string) =>
    onChange(
      options.map((option, index) => (index === place ? { ...option, [part]: text } : option)),
      `option:${place}:${part}`,
    );
  function add() {
    const taken = new Set(options.map(({ value }) => String(value)));
    let index = options.length + 1;
    while (taken.has('option_' + index)) index += 1;
    onChange([...options, { value: 'option_' + index, label: '' }]);
  }

  return (
    <div className="sd-form-builder__options" role="group" aria-label={tx('options')}>
      {!!options.length && (
        <div className="sd-form-builder__option" data-head="" aria-hidden="true">
          <span />
          <span>{tx('option.value')}</span>
          <span>{tx('option.label')}</span>
        </div>
      )}
      <div ref={list} className="sd-form-builder__option-list">
        {shown.map((place, position) => {
          const at = Number(place);
          const { value, label } = options[at]!;
          const number = position + 1;
          const { onKeyDown, ...grip } = handle(place);
          return (
            <div
              key={place}
              className="sd-form-builder__option"
              data-reorder={place}
              data-held={held === place || undefined}
            >
              <button
                type="button"
                className="sd-form-builder__option-grip"
                aria-label={tx('option.reorder', { index: number })}
                {...grip}
                onKeyDown={(event) => {
                  if (!step(event, at)) onKeyDown(event);
                }}
              >
                <GlyphGripVertical />
              </button>
              <input
                className="sd-form-builder__option-text"
                data-code=""
                value={value}
                aria-label={tx('option.value') + ' ' + number}
                aria-invalid={duplicates.has(String(value)) || undefined}
                onChange={(event) => edit(at, 'value', event.target.value)}
              />
              <input
                className="sd-form-builder__option-text"
                value={label}
                aria-label={tx('option.label') + ' ' + number}
                onChange={(event) => edit(at, 'label', event.target.value)}
              />
              <button
                type="button"
                className="sd-form-builder__option-remove"
                aria-label={tx('option.remove') + ': ' + (label || value || number)}
                onClick={() => onChange(options.filter((_, index) => index !== at))}
              >
                <GlyphX />
              </button>
            </div>
          );
        })}
      </div>
      {!!duplicates.size && (
        <div className="sd-form-builder__option-error" role="alert">
          {tx('option.duplicate')}
        </div>
      )}
      <button type="button" className="sd-form-builder__option-add" onClick={add}>
        <GlyphPlus />
        {tx('option.add')}
      </button>
      <span className="sd-form-builder__sr" role="status">
        {message}
      </span>
    </div>
  );
}
