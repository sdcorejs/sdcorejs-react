import { useState } from 'react';
import { SdInput } from '../../../../forms/input/index.js';

/**
 * A field whose text is stored in a cleaned form, such as a list of names. It keeps what the user types as long as that
 * means the stored text, so that a comma or a space at the end does not vanish.
 */
export function DraftInput({
  label,
  text,
  clean,
  onChange,
}: {
  label: string;
  text: string;
  clean: (typed: string) => string;
  onChange: (cleaned: string) => void;
}) {
  const [draft, setDraft] = useState(text);
  return (
    <SdInput
      size="sm"
      hideInlineError
      label={label}
      model={clean(draft) === text ? draft : text}
      onModelChange={(typed) => {
        setDraft(typed ?? '');
        onChange(clean(typed ?? ''));
      }}
    />
  );
}
