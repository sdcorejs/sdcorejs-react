import { useRef, useState } from 'react';
import { GlyphChevronDown, GlyphChevronUp } from '../../../components/icon/src/lucide.js';
import { SdButton } from '../../../components/button/index.js';
import { useSdI18n } from '../../../core/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { sdLocalStartOfDay } from '../../models/index.js';
import { CalendarPanel } from '../../date/src/calendar-panel.js';
import { clampDate } from '../../date/src/calendar-period.js';
import { MonthGrid } from '../../date/src/month-grid.js';
import { dateControlsEqual } from '../../date/src/date-input.util.js';
import { precision } from './datetime-adapter.js';
import { changeUnit, type ClockUnit, unitLimit, valueOfUnit, withTime } from './datetime-clock.js';

type UnitProps = { unit: ClockUnit; time: Date; change: (next: Date) => void };
function TimeUnit({ unit, time, change }: UnitProps) {
  const { t } = useSdI18n();
  const value = valueOfUnit(time, unit);
  const [typing, setTyping] = useState<string | null>(null);
  function move(key: string) {
    const next = changeUnit(time, unit, { key });
    if (next === time) return false;
    setTyping(null);
    change(next);
    return true;
  }
  return (
    <div className="sd-datetime-clock__unit">
      <div className="sd-datetime-clock__stepper">
        <input
          role="spinbutton"
          inputMode="numeric"
          autoComplete="off"
          aria-valuemin={0}
          aria-valuemax={unitLimit(unit)}
          aria-valuenow={value}
          aria-label={t(`core.form.time-spinner.${unit}`)}
          value={typing ?? String(value).padStart(2, '0')}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={() => setTyping(null)}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
            const next = changeUnit(time, unit, { text: digits });
            setTyping(!digits || Number(digits) <= unitLimit(unit) ? digits : String(unitLimit(unit)));
            if (next !== time) change(next);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Enter' || move(e.key)) e.preventDefault();
          }}
        />
        <button
          type="button"
          aria-label={t(`core.form.time-spinner.increase-${unit}`)}
          onClick={() => move('ArrowUp')}
        >
          <GlyphChevronUp aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={t(`core.form.time-spinner.decrease-${unit}`)}
          onClick={() => move('ArrowDown')}
        >
          <GlyphChevronDown aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

interface DatetimePanelProps {
  id: string;
  autoId?: string;
  label: string;
  initial: Date;
  seconds: boolean;
  min: Date | null;
  max: Date | null;
  constraint: (value: Date) => string | undefined;
  close: (restore?: boolean) => void;
  apply: (value: Date) => void;
}

export function DatetimePanel({
  initial,
  seconds,
  min,
  max,
  constraint,
  apply,
  ...panel
}: DatetimePanelProps) {
  const { t } = useSdI18n();
  const dates = useSdDateTime();
  const [time, change] = useState(() => precision(initial, seconds));
  const [active, setActive] = useState(() => sdLocalStartOfDay(initial));
  const focused = useRef<HTMLButtonElement>(null);
  const first = min && sdLocalStartOfDay(min);
  const last = max && sdLocalStartOfDay(max);
  const selected = sdLocalStartOfDay(time);
  const error = constraint(time);
  const units: ClockUnit[] = seconds ? ['hour', 'minute', 'second'] : ['hour', 'minute'];
  return (
    <CalendarPanel {...panel} kind="datetime" focused={focused}>
      <MonthGrid
        active={clampDate(active, first, last)}
        setActive={setActive}
        today={dates.today()}
        focused={focused}
        min={first}
        max={last}
        allowed={(day) => (!first || day >= first) && (!last || day <= last)}
        dateClass={(day) => (dateControlsEqual(day, selected) ? 'sd-date-selected' : '')}
        select={(day) => change(withTime(day, time))}
      />
      <div role="group" aria-label={t('core.data-type.time')} className="sd-datetime-clock">
        <span className="sd-datetime-clock__caption" aria-hidden="true">
          {t('core.data-type.time')}
        </span>
        {units.map((unit) => (
          <TimeUnit key={unit} unit={unit} time={time} change={change} />
        ))}
      </div>
      {error && (
        <span className="sd-input__error" role="alert">
          {error}
        </span>
      )}
      <div className="sd-popup__footer">
        <SdButton
          size="sm"
          type="text"
          color="primary"
          title={t('core.form.datetime.now')}
          onClick={() => {
            const now = precision(dates.now(), seconds);
            change(now);
            setActive(sdLocalStartOfDay(now));
          }}
        />
        <span className="sd-popup__spacer" />
        <SdButton
          size="sm"
          type="text"
          color="secondary"
          title={t('core.common.cancel')}
          onClick={() => panel.close(true)}
        />
        <SdButton
          size="sm"
          type="fill"
          color="primary"
          title={t('core.form.datetime.confirm')}
          disabled={!!error}
          onClick={() => {
            if (!error) apply(time);
          }}
        />
      </div>
    </CalendarPanel>
  );
}
