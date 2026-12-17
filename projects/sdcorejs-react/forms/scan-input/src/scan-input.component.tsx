import { useId, useState, useRef, useLayoutEffect, useImperativeHandle, type KeyboardEvent } from 'react';
import {
  BarcodeOutlined,
  CameraOutlined,
  PushpinFilled,
  PushpinOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  LoadingOutlined,
  UndoOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import { Button } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import { SdBadge } from '../../../components/badge/index.js';
import { SdModal } from '../../../components/modal/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { useSdFormControl } from '../../models/index.js';
import { FieldLabel } from '../../label/src/label.component.js';
import { ɵsdClassifyScanBurst, ɵsdIsPrintableKey } from './scan-input.wedge.js';
import { ScanPipeline } from './scan-pipeline.js';
import { useCamera } from './use-camera.js';
import { signal } from './scan-feedback.js';
import type { SdScanEvent, SdScanResult } from './scan-input.model.js';
import type { SdScanInputProps } from './scan-input.types.js';

interface Row {
  id: number;
  state: SdScanResult['status'] | 'error' | 'validating';
  code: string;
  at: Date;
  message: string;
  event?: SdScanEvent;
}
const colors = {
  accepted: 'success',
  duplicate: 'warning',
  rejected: 'error',
  error: 'error',
  validating: 'secondary',
} as const;
const emptyBuffer = () => ({ manual: false, times: [] as number[], ime: false });

/** Keep raw keystrokes outside React state. Only accepted codes update the public value. */
export function SdScanInput({ ref, ...props }: SdScanInputProps) {
  const { t } = useSdI18n();
  const dates = useSdDateTime();
  const generated = useId();
  const id = props.id || 'S' + generated;
  const auto = props.autoId ? 'forms-scan-input-' + props.autoId : undefined;
  const {
    model = null,
    size = 'md',
    label,
    helperText,
    terminators = ['Enter', 'Tab'],
    wedgeInterval = 30,
  } = props;
  const field = useSdFormControl<string>({ ...props, name: props.name ?? id, model });
  const viewed = field.isViewed || field.isInline;
  const enabled = !viewed && !field.disabled && !field.readonly;
  const input = useRef<HTMLInputElement>(null);
  const cameraButton = useRef<HTMLButtonElement>(null);
  const buffer = useRef(emptyBuffer());
  const pipeline = useRef<ScanPipeline | null>(null);
  const seq = useRef(0);
  const [busy, setBusy] = useState(false);
  const [feedback, show] = useState<Row>();
  const [history, setHistory] = useState<Row[]>([]);
  const [focused, setFocused] = useState(false);
  const [localKeep, setKeep] = useState(false);
  const keep = props.keepFocus ?? localKeep;
  const limit = size === 'sm' ? 0 : Math.max(0, Math.min(50, Math.floor(props.historySize || 0)));
  const error = field.touched || field.dirty ? field.errorMessage : undefined;
  const described = error || helperText ? id + '-description' : undefined;
  const placeholder = props.placeholder || t('core.component.scan-input.placeholder');
  const focus = () => (input.current ?? cameraButton.current)?.focus();
  const { attach, ...camera } = useCamera({
    ...props,
    enabled,
    send: (raw, format) => pipeline.current?.send(raw, 'camera', format),
  });
  useLayoutEffect(() => {
    if (camera.failed) input.current?.focus();
  }, [camera.failed]);
  function display(result: Row) {
    show(result);
    if (limit) setHistory((old) => [result, ...old].slice(0, limit));
    signal(props.feedback, result.state === 'accepted');
  }
  function change(code: string | null) {
    field.markAsDirty();
    if (code === model) return;
    props.onModelChange?.(code);
    props.onSdChange?.(code);
  }
  function restore() {
    const element = input.current;
    if (!keep || !enabled || !element || camera.visible) return;
    const doc = element.ownerDocument;
    if (doc.activeElement && doc.activeElement !== doc.body) return;
    if (doc.querySelector('[aria-modal="true"],dialog[open],[role="dialog"]:not([aria-hidden="true"])'))
      return;
    element.focus({ preventScroll: true });
  }
  const options = {
    ...props,
    enabled,
    accept: change,
    busy: setBusy,
    restore,
    checking: (code: string) =>
      show({ id: ++seq.current, state: 'validating' as const, code, at: new Date(), message: '' }),
    finish: (event: SdScanEvent, count: number) => {
      const { code, at, result } = event;
      const duplicate =
        result.status === 'duplicate' && count > 1
          ? t('core.component.scan-input.duplicate', {
              code,
              count,
              seconds: Math.round((props.duplicateWindow ?? 10000) / 1000),
            })
          : '';
      display({
        id: ++seq.current,
        code,
        at,
        event,
        state: result.status,
        message: [duplicate, result.message].filter(Boolean).join(' '),
      });
    },
    refuse: (code: string, at: Date, reason: 'queue-full' | 'validate-failed', count: number) => {
      display({
        id: ++seq.current,
        code,
        at,
        state: 'error',
        message:
          reason === 'queue-full'
            ? t('core.component.scan-input.queue-full', { count })
            : t('core.component.scan-input.validate-failed', { code }),
      });
    },
  };
  const current = useRef(options);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useLayoutEffect(() => {
    current.current = options;
  });
  useLayoutEffect(() => {
    const entry = new ScanPipeline(() => current.current);
    pipeline.current = entry;
    return () => {
      clearTimeout(blurTimer.current);
      entry.destroy();
      pipeline.current = null;
    };
  }, []);
  useLayoutEffect(() => {
    if (!enabled) pipeline.current?.discard();
  }, [enabled]);
  function reset() {
    if (input.current) input.current.value = '';
    buffer.current = emptyBuffer();
  }
  function clear() {
    if (!enabled) return;
    reset();
    show(undefined);
    if (model !== null) change(null);
  }
  function undo() {
    if (!enabled || !feedback?.event) return;
    show(undefined);
    setHistory((items) => items.filter((entry) => entry.id !== feedback.id));
    pipeline.current?.undo(feedback.event);
    props.onSdUndo?.(feedback.event);
    focus();
  }
  function keydown(e: KeyboardEvent<HTMLInputElement>) {
    const element = e.currentTarget;
    const burst = buffer.current;
    if (!enabled || e.nativeEvent.isComposing || burst.ime) return;
    if (ɵsdIsPrintableKey(e)) {
      if (!element.value) burst.times = [];
      burst.times.push(Date.now());
      return;
    }
    if (e.key === 'Escape' && element.value) {
      e.preventDefault();
      e.stopPropagation();
      reset();
      return;
    }
    if ((e.key !== 'Enter' && e.key !== 'Tab') || !terminators.includes(e.key)) return;
    const times = e.key === 'Tab' ? [...burst.times, Date.now()] : burst.times;
    const source = burst.manual ? 'keyboard' : ɵsdClassifyScanBurst(times, wedgeInterval);
    const raw = element.value;
    if (e.key === 'Tab' && (e.shiftKey || source !== 'scanner' || !raw.trim())) return;
    e.preventDefault();
    reset();
    pipeline.current?.send(raw, source);
  }
  useImperativeHandle(ref, () => ({
    formControl: field,
    focus,
    clear,
    openCamera: camera.open,
    closeCamera() {
      camera.close();
      // While support is pending there is no modal to restore focus on close.
      if (!camera.visible && enabled) focus();
    },
    reValidate: field.reValidate,
  }));
  if (viewed)
    return (
      <div className="sd-input">
        {label && <span className="sd-input__label">{label}</span>}
        <span>{model || '--'}</span>
      </div>
    );
  const suffix = (value: string) => (auto ? auto + '-' + value : undefined);
  const statusLabel = (row: Row) =>
    row.state === 'validating'
      ? t('core.component.scan-input.validating')
      : t(`core.component.scan-input.result.${row.state === 'error' ? 'rejected' : row.state}`);
  const announced = feedback
    ? t('core.component.scan-input.announce', {
        code: feedback.code,
        result: statusLabel(feedback),
        message: feedback.message,
      })
    : '';
  const polite = feedback?.state === 'accepted' || feedback?.state === 'validating';
  const active = feedback?.state ?? (focused ? 'ready' : 'idle');
  const buttonSize = size === 'sm' ? 'small' : size === 'lg' ? 'large' : 'middle';
  const cameraTitle = t('core.component.scan-input.camera.open');
  const modeTitle = t('core.component.scan-input.mode.scanner');
  return (
    <div className="sd-scan-input sd-input" data-busy={busy} data-size={size} data-invalid={!!error}>
      {label && <FieldLabel label={label} id={id} required={field.required} />}
      <div className="sd-scan-input__bar" data-camera-only={camera.only}>
        {!camera.only && (
          <>
            <BarcodeOutlined className="sd-scan-input__icon" aria-hidden="true" />
            <input
              id={id}
              name={field.name}
              ref={input}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              inputMode={props.virtualKeyboard === false ? 'none' : 'text'}
              data-autoid={auto}
              data-value={model ?? ''}
              data-empty={!model}
              data-required={field.required}
              data-disabled={field.disabled}
              data-invalid={!!error}
              disabled={field.disabled}
              readOnly={field.readonly}
              placeholder={placeholder}
              aria-label={label ? undefined : placeholder}
              aria-required={field.required}
              aria-invalid={!!error}
              aria-describedby={described}
              aria-busy={busy}
              onKeyDown={keydown}
              onCompositionStart={() => {
                buffer.current.ime = true;
                buffer.current.manual = true;
              }}
              onCompositionEnd={() => {
                buffer.current.ime = false;
                buffer.current.manual = true;
              }}
              onPaste={() => {
                buffer.current.manual = true;
              }}
              onInput={(e) => {
                if (!e.currentTarget.value) {
                  buffer.current = emptyBuffer();
                  return;
                }
                const kind = (e.nativeEvent as InputEvent).inputType;
                if (kind && kind !== 'insertText') buffer.current.manual = true;
              }}
              onFocus={() => {
                setFocused(true);
                props.onSdFocus?.();
              }}
              onBlur={() => {
                setFocused(false);
                field.markAsTouched();
                props.onSdBlur?.(model);
                clearTimeout(blurTimer.current);
                if (keep) blurTimer.current = setTimeout(() => current.current.restore(), 0);
              }}
            />
            {size !== 'sm' && (
              <button
                type="button"
                className="sd-input__picker sd-scan-input__mode"
                data-autoid={suffix('mode')}
                aria-pressed={keep}
                aria-label={modeTitle}
                title={modeTitle}
                disabled={!enabled}
                onClick={() => {
                  setKeep(!keep);
                  props.onKeepFocusChange?.(!keep);
                  if (!keep) focus();
                }}
              >
                {keep ? <PushpinFilled aria-hidden="true" /> : <PushpinOutlined aria-hidden="true" />}
              </button>
            )}
          </>
        )}
        {camera.button && (
          <Button
            size={camera.only ? buttonSize : 'small'}
            {...(camera.only ? {} : { color: 'default' as const, variant: 'filled' as const })}
            className="sd-scan-input__camera-button"
            icon={<CameraOutlined aria-hidden="true" />}
            ref={cameraButton}
            id={camera.only ? id : undefined}
            aria-label={cameraTitle}
            title={cameraTitle}
            aria-describedby={camera.only ? described : undefined}
            data-autoid={suffix('camera')}
            disabled={!enabled}
            onClick={() => void camera.open()}
          >
            {(camera.only || size !== 'sm') && <span>{cameraTitle}</span>}
          </Button>
        )}
      </div>
      {(error || helperText) && (
        <span
          id={described}
          role={error ? 'alert' : undefined}
          className={
            error ? (props.hideInlineError ? 'sd-input__hidden' : 'sd-input__error') : 'sd-input__helper'
          }
        >
          {error || helperText}
        </span>
      )}
      {camera.warning && <span role="alert">{t('core.component.scan-input.camera.unavailable')}</span>}
      <div className="sd-scan-input__feedback" data-state={active}>
        <span className="sd-input__hidden" role="status" aria-busy={busy}>
          {polite && announced}
        </span>
        <span className="sd-input__hidden" role="alert">
          {!polite && announced}
        </span>
        {feedback ? (
          <>
            <span aria-hidden="true" className="sd-scan-input__message" title={announced}>
              {active === 'accepted' ? (
                <CheckCircleOutlined />
              ) : active === 'validating' ? (
                <LoadingOutlined />
              ) : active === 'duplicate' ? (
                <SyncOutlined />
              ) : (
                <CloseCircleOutlined />
              )}{' '}
              {announced}
            </span>
            {props.undoable && feedback.event && active !== 'rejected' && (
              <Button
                size="small"
                icon={<UndoOutlined aria-hidden="true" />}
                disabled={!enabled}
                data-autoid={suffix('undo')}
                onClick={undo}
              >
                {t('core.component.scan-input.undo')}
              </Button>
            )}
          </>
        ) : focused ? (
          t('core.component.scan-input.ready')
        ) : null}
      </div>
      {limit > 0 && (
        <table data-autoid={suffix('history')}>
          <caption>{t('core.component.scan-input.history.title')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('core.component.scan-input.history.time')}</th>
              <th scope="col">{t('core.component.scan-input.history.code')}</th>
              <th scope="col">{t('core.component.scan-input.history.result')}</th>
            </tr>
          </thead>
          <tbody>
            {history.length ? (
              history.slice(0, limit).map((row) => (
                <tr
                  key={row.id}
                  data-code={row.code}
                  data-status={row.state === 'error' ? 'rejected' : row.state}
                >
                  <td>{dates.toFormat(row.at, 'HH:mm:ss')}</td>
                  <td>{row.code}</td>
                  <td>
                    <SdBadge type="round" color={colors[row.state]} title={statusLabel(row)} /> {row.message}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={3}>{t('core.component.scan-input.history.empty')}</td>
              </tr>
            )}
          </tbody>
        </table>
      )}
      <SdModal
        title={cameraTitle}
        width="490px"
        open={camera.visible}
        enableBackdropClose
        onOpenChange={(open) => {
          if (!open) camera.close();
        }}
        onSdClosed={focus}
      >
        {camera.visible && (
          <div className="sd-scan-input__camera">
            <video ref={attach} aria-label={cameraTitle} autoPlay muted playsInline />
            {camera.canSwitch && (
              <Button onClick={camera.switchCamera} data-autoid={suffix('camera-switch')}>
                {t('core.component.scan-input.camera.switch')}
              </Button>
            )}
            <Button onClick={camera.manual} data-autoid={suffix('camera-manual')}>
              {t('core.component.scan-input.camera.manual')}
            </Button>
          </div>
        )}
      </SdModal>
    </div>
  );
}
