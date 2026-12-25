import { SdSelect } from '../../../../forms/select/index.js';

export interface Choice<T extends string | number = string> {
  readonly value: T;
  readonly display: string;
}
/** A list to pick one from. The model is null while nothing is picked. */
export function Pick<T extends string | number>({
  label,
  items,
  model,
  error,
  clearable = false,
  onPick,
}: {
  label: string;
  items: readonly Choice<T>[];
  model: T | null | undefined;
  error?: string;
  /** Lets the user go back to nothing. */
  clearable?: boolean;
  onPick: (value: T | null) => void;
}) {
  return (
    <SdSelect
      size="sm"
      label={label}
      items={items}
      valueField="value"
      displayField="display"
      model={model ?? null}
      clearable={clearable}
      inlineError={error || undefined}
      onModelChange={(value) => onPick(value as T | null)}
    />
  );
}
