import type { ReactNode, RefObject } from 'react';
import { PopupPanel } from '../../../components/popup/src/popup-panel.js';

interface CalendarPanelProps {
  id: string;
  kind?: 'date' | 'date-range' | 'datetime' | 'chip-calendar';
  autoId?: string;
  label: string;
  focused: RefObject<HTMLButtonElement | null>;
  close: (returnFocus?: boolean) => void;
  children: ReactNode;
}

const anchors = {
  date: '.sd-input__control',
  datetime: '.sd-input__control',
  'date-range': '.sd-date-range__row',
  'chip-calendar': '.sd-chip-field__row',
};

/** Keep focus inside the field hierarchy so choosing days does not trigger blur validation. */
export function CalendarPanel({ kind = 'chip-calendar', ...panel }: CalendarPanelProps) {
  return (
    <PopupPanel
      {...panel}
      className={`sd-month sd-${kind}-panel`}
      anchor={anchors[kind]}
      // The time below the days is easy to miss once it scrolls out of view.
      cover={kind === 'datetime'}
    />
  );
}
