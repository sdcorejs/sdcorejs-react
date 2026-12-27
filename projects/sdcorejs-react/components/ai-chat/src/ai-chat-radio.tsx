import { useState, type ReactNode } from 'react';

interface RadioGroupProps<V> {
  className: string;
  label: string;
  options: readonly { value: V; content: ReactNode }[];
  picked: V | undefined;
  disabled?: boolean;
  /** The arrow keys pick at once, as in a form. Otherwise they only go there, because a pick sends something. */
  pickOnMove?: boolean;
  onPick: (value: V) => void;
}

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Buttons of which one is picked. Tab goes to the last one that had the focus, the picked one, or the first. */
export function RadioGroup<V extends string | symbol>({
  className,
  label,
  options,
  picked,
  disabled = false,
  pickOnMove = false,
  onPick,
}: RadioGroupProps<V>) {
  const [focused, setFocused] = useState<number>();
  const start = options.findIndex(({ value }) => value === picked);
  const at = focused ?? Math.max(0, start);
  return (
    <div
      className={className}
      role="radiogroup"
      aria-label={label}
      onKeyDown={(event) => {
        const radios = Array.from(event.currentTarget.querySelectorAll('button'));
        const from = radios.indexOf(event.target as HTMLButtonElement);
        const step = STEPS[event.key];
        const to = step ? from + step : event.key === 'Home' ? 0 : event.key === 'End' ? -1 : undefined;
        if (from < 0 || to === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        const next = (to + radios.length) % radios.length;
        radios[next]!.focus();
        const { value } = options[next]!;
        if (pickOnMove && value !== picked) onPick(value);
      }}
    >
      {options.map(({ value, content }, index) => (
        <button
          key={index}
          type="button"
          role="radio"
          aria-checked={value === picked}
          tabIndex={index === at ? 0 : -1}
          disabled={disabled}
          onFocus={() => setFocused(index)}
          onClick={() => onPick(value)}
        >
          {content}
        </button>
      ))}
    </div>
  );
}
