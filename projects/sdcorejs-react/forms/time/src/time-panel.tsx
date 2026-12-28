import { useId, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { SdButton } from '../../../components/button/index.js';
import { PopupPanel } from '../../../components/popup/src/popup-panel.js';
import { sdNormalizeTime, sdParseTime, sdValidateTime } from './time-value.js';

interface ColumnProps {
  label: string;
  values: readonly number[];
  value: number;
  list: RefObject<HTMLDivElement | null>;
  /** Move the draft with the keyboard. */
  move: (value: number) => void;
  /** Choose with the pointer. */
  choose: (value: number) => void;
  confirm: () => void;
  leave: () => void;
}

const two = (value: number) => String(value).padStart(2, '0');

/** Scroll the column only. scrollIntoView would also move the page behind the panel. */
function center(node: HTMLElement | null) {
  const option = node?.querySelector<HTMLElement>('[aria-selected="true"]');
  if (node && option)
    node.scrollTo?.({ top: option.offsetTop - (node.clientHeight - option.offsetHeight) / 2 });
}

function Column({ label, values, value, list, move, choose, confirm, leave }: ColumnProps) {
  const id = useId();
  const index = values.indexOf(value);
  useLayoutEffect(() => center(list.current), [list, value]);
  return (
    <div
      ref={list}
      role="listbox"
      tabIndex={0}
      aria-label={label}
      aria-activedescendant={index >= 0 ? id + value : undefined}
      className="sd-time-panel__column"
      onKeyDown={(event) => {
        const steps: Record<string, number> = {
          ArrowDown: index + 1,
          ArrowUp: index < 0 ? 0 : index - 1,
          Home: 0,
          End: values.length - 1,
          PageDown: index + 5,
          PageUp: index - 5,
        };
        const next = steps[event.key];
        if (next !== undefined) {
          const target = values[Math.min(values.length - 1, Math.max(0, next))];
          if (target !== undefined) move(target);
        } else if (event.key === 'Enter' || event.key === ' ') confirm();
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') leave();
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {values.map((item) => (
        <div
          key={item}
          id={id + item}
          role="option"
          aria-selected={item === value}
          className="sd-time-panel__option"
          onClick={() => choose(item)}
        >
          {two(item)}
        </div>
      ))}
    </div>
  );
}

interface TimePanelProps {
  id: string;
  autoId?: string;
  label: string;
  initial: string;
  min?: string | null;
  max?: string | null;
  step: number;
  close: (returnFocus?: boolean) => void;
  apply: (value: string) => void;
}

/** Hours and minutes in 24-hour form. The draft stays local until a minute or the action confirms it. */
export function TimePanel({ id, autoId, label, initial, min, max, step, close, apply }: TimePanelProps) {
  const { t } = useSdI18n();
  const [draft, setDraft] = useState(initial);
  const hours = useRef<HTMLDivElement>(null);
  const minutes = useRef<HTMLDivElement>(null);
  // The columns have no size before the panel is in the top layer. Its effect runs before this one.
  useLayoutEffect(() => {
    center(hours.current);
    center(minutes.current);
  }, []);
  const limits = { min: sdNormalizeTime(min), max: sdNormalizeTime(max), step };
  const { hour, minute } = sdParseTime(draft) ?? { hour: 0, minute: 0 };
  const minutesOf = (h: number) =>
    Array.from({ length: 60 }, (_, m) => m).filter((m) => !sdValidateTime(two(h) + ':' + two(m), limits));
  const choices = Array.from({ length: 24 }, (_, h) => h).filter((h) => minutesOf(h).length > 0);
  const valid = !sdValidateTime(draft, limits);
  function chooseHour(next: number) {
    const allowed = minutesOf(next);
    const nearest = allowed.reduce(
      (best, m) => (Math.abs(m - minute) < Math.abs(best - minute) ? m : best),
      allowed[0] ?? 0,
    );
    setDraft(two(next) + ':' + two(nearest));
  }
  function confirm() {
    if (valid) apply(draft);
  }
  return (
    <PopupPanel
      id={id}
      autoId={autoId}
      className="sd-time-panel"
      label={label}
      anchor=".sd-input__control"
      focused={hours}
      close={close}
    >
      <div className="sd-time-panel__columns">
        <Column
          label={t('core.form.time-spinner.hour')}
          values={choices}
          value={hour}
          list={hours}
          move={chooseHour}
          choose={chooseHour}
          confirm={confirm}
          leave={() => minutes.current?.focus()}
        />
        <Column
          label={t('core.form.time-spinner.minute')}
          values={minutesOf(hour)}
          value={minute}
          list={minutes}
          move={(m) => setDraft(two(hour) + ':' + two(m))}
          choose={(m) => apply(two(hour) + ':' + two(m))}
          confirm={confirm}
          leave={() => hours.current?.focus()}
        />
      </div>
      <div className="sd-popup__footer">
        <output className="sd-popup__spacer">{draft}</output>
        <SdButton
          size="sm"
          type="fill"
          color="primary"
          title={t('core.form.time.confirm')}
          disabled={!valid}
          onClick={confirm}
        />
      </div>
    </PopupPanel>
  );
}
