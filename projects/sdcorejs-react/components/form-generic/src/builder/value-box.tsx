// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/components/value-box), MIT.
import { useId, type ReactNode } from 'react';
import { SdTooltip } from '../../../../directives/index.js';
import { GlyphPencil } from '../../../icon/src/lucide.js';
import { useBuilderText } from './state/builder-context.js';
import { mappingText, type MappingRow } from './state/mapping-summary.js';

/**
 * Shows a setting that a dialog edits, such as a condition. These are long and have a structure, so a narrow panel is no
 * place to edit them. The box shows three lines, its tooltip all of it.
 */
export function ValueBox({
  label,
  text,
  empty,
  editLabel,
  onEdit,
  children,
}: {
  label: string;
  /** All of the content. Empty when nothing is set. */
  text: string;
  empty: string;
  editLabel?: string;
  onEdit: () => void;
  children: ReactNode;
}) {
  const { tx } = useBuilderText();
  const id = useId();
  const content = (
    <div className="sd-form-builder__value-text" data-empty={!text || undefined}>
      {text ? children : empty}
    </div>
  );
  return (
    <div className="sd-form-builder__field" role="group" aria-labelledby={id}>
      <div id={id} className="sd-form-builder__label">
        {label}
      </div>
      <div className="sd-form-builder__value">
        {text ? <SdTooltip content={text}>{content}</SdTooltip> : content}
        <button
          type="button"
          className="sd-form-builder__value-edit"
          aria-label={(editLabel ?? tx('value-box.edit')) + ': ' + label}
          onClick={onEdit}
        >
          <GlyphPencil />
        </button>
      </div>
    </div>
  );
}

/** A box with lines `name = value`. */
export function MappingBox(props: { label: string; rows: readonly MappingRow[]; onEdit: () => void }) {
  const { tx } = useBuilderText();
  const { rows } = props;
  return (
    <ValueBox {...props} text={mappingText(rows)} empty={tx('value-box.empty')}>
      {rows.map(({ name, value }) => (
        <div key={name} className="sd-form-builder__mapping">
          <span>{name}</span> = <code>{value}</code>
        </div>
      ))}
    </ValueBox>
  );
}
