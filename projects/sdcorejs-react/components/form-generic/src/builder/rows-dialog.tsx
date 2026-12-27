import type { ReactNode } from 'react';
import { SdButton } from '../../../button/index.js';
import { GlyphCheck, GlyphPlus, GlyphTrash2 } from '../../../icon/src/lucide.js';
import { SdModal } from '../../../modal/index.js';
import type { useEditDialog } from './dialog.js';
import { Help } from './help.js';
import { useBuilderText } from './state/builder-context.js';

/** A dialog that edits the rows of a list, with a button to add one. */
export function RowsDialog({
  title,
  width,
  hint,
  empty,
  dialog,
  invalid,
  add,
  onAdd,
  onAccept,
  children,
}: {
  title: string;
  width: string;
  hint?: string;
  /** Shows in place of the rows while there are none. */
  empty?: string;
  dialog: ReturnType<typeof useEditDialog>['props'];
  invalid?: boolean;
  /** The text of the button that adds a row. */
  add?: string;
  /** Absent when the rows are given. */
  onAdd?: () => void;
  onAccept: () => void;
  children: ReactNode[];
}) {
  const { tx } = useBuilderText();
  return (
    <SdModal
      {...dialog}
      title={title}
      width={width}
      footer={
        <SdButton
          type="fill"
          color="primary"
          prefixIcon={<GlyphCheck />}
          title={tx('confirm')}
          disabled={invalid}
          onClick={onAccept}
        />
      }
    >
      <div className="sd-form-builder__rows">
        {hint && <Help>{hint}</Help>}
        {children.length ? (
          children
        ) : (
          <div className="sd-form-builder__rows-none">{empty ?? tx('value-box.empty')}</div>
        )}
        {onAdd && (
          <div>
            <SdButton
              type="text"
              color="primary"
              prefixIcon={<GlyphPlus />}
              title={add ?? tx('add-field')}
              onClick={onAdd}
            />
          </div>
        )}
      </div>
    </SdModal>
  );
}

/** The button at the end of a row. Its place stays empty for a row that cannot go. */
export function RemoveRow({ name, onRemove }: { name: string; onRemove?: () => void }) {
  const { tx } = useBuilderText();
  const text = tx('delete');
  return (
    <div className="sd-form-builder__rows-remove">
      {onRemove && (
        <SdButton
          type="text"
          color="error"
          size="sm"
          prefixIcon={<GlyphTrash2 />}
          tooltip={name ? text + ': ' + name : text}
          onClick={onRemove}
        />
      )}
    </div>
  );
}
