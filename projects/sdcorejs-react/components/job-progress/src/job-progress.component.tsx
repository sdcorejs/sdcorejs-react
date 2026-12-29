import { useSdI18n } from '../../../core/index.js';
import { fieldFlag, type FieldFlag } from '../../../forms/models/src/field-flag.js';
import type { SdTaskState } from '../../../services/task/task.model.js';
import { useSdTask } from '../../../services/task/use-task.js';
import { SdButton } from '../../button/index.js';

export type SdJobProgressMode = 'bar' | 'compact' | 'details';
export interface SdJobProgressProps {
  /** Task watched by the SdTaskService of the nearest SdServicesProvider. */
  taskId?: string;
  /** State from the owner. It takes precedence over taskId. */
  state?: SdTaskState;
  /** Compact puts the bar beside the name. Details adds the message. Defaults to bar. */
  mode?: SdJobProgressMode;
  /** Overrides the title of the state. */
  title?: string;
  /** Overrides the message of the state. Shown in details mode. */
  message?: string;
  /** Offer cancel while the job runs and retry when it stopped. Defaults to true. */
  showActions?: FieldFlag;
  /** After taskId was asked to cancel. With state, the owner does the work here. */
  onCancel?: () => void;
  onRetry?: () => void;
}

/** Status of one long-running job. It renders nothing while there is no state. */
export function SdJobProgress({
  taskId,
  state: given,
  mode = 'bar',
  title: name,
  message: note,
  onCancel,
  onRetry,
  ...props
}: SdJobProgressProps) {
  const { t } = useSdI18n();
  const watched = useSdTask(taskId);
  const task = given ? undefined : watched;
  const state = given ?? task?.state;
  const status = state?.status ?? 'idle';
  const progress = Number.isFinite(state?.progress)
    ? Math.max(0, Math.min(100, state?.progress as number))
    : undefined;
  const title = name ?? state?.title;
  const message = note ?? state?.message;
  const statusText = t(`core.component.job-progress.status.${status}`);
  const label = title ? `${title}: ${statusText}` : statusText;
  const problem = state?.error ?? task?.error;
  const actions = fieldFlag(props.showActions, true);
  const running = status === 'queued' || status === 'running';
  const canCancel = actions && (task ? task.canCancel : running);
  const canRetry = actions && (task ? task.canRetry : status === 'failed' || status === 'cancelled');
  return (
    <div className="sd-job-progress" data-mode={mode} data-status={status}>
      {/* Only a new status speaks. The number changes too often for that. */}
      <span className="sd-job-progress__live" role="status">
        {state ? label : ''}
      </span>
      {state && (
        <section className="sd-job-progress__panel" aria-label={label}>
          <div className="sd-job-progress__header">
            {title && <strong className="sd-job-progress__title">{title}</strong>}
            <span className="sd-job-progress__status">{statusText}</span>
            {progress !== undefined && (
              <span className="sd-job-progress__percentage">{Math.round(progress)}%</span>
            )}
          </div>
          {(running || progress !== undefined) && (
            <div
              className="sd-job-progress__track"
              role="progressbar"
              aria-label={label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              data-indeterminate={progress === undefined}
            >
              <span style={progress === undefined ? undefined : { width: progress + '%' }} />
            </div>
          )}
          {mode === 'details' && message && (
            <div className="sd-job-progress__message" data-task-details="">
              {message}
            </div>
          )}
          {problem != null && (
            <div className="sd-job-progress__error" role="alert">
              {problem instanceof Error ? problem.message : String(problem)}
            </div>
          )}
          {(canCancel || canRetry) && (
            <div className="sd-job-progress__actions">
              {canCancel && (
                <span data-task-cancel="">
                  <SdButton
                    size="sm"
                    type="outline"
                    title={t('core.component.job-progress.cancel')}
                    onClick={() => {
                      void task?.cancel();
                      onCancel?.();
                    }}
                  />
                </span>
              )}
              {canRetry && (
                <span data-task-retry="">
                  <SdButton
                    size="sm"
                    color="primary"
                    title={t('core.component.job-progress.retry')}
                    onClick={() => {
                      task?.retry();
                      onRetry?.();
                    }}
                  />
                </span>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
