import type { ReactNode } from 'react';
import { fieldFlag, type FieldFlag } from '../../../forms/models/src/field-flag.js';

export interface SdQuickActionProps {
  /** Show the bar. It stays mounted, so it can slide in and out. */
  opened?: FieldFlag;
  /** Keep the bar in the layout of its owner, for example a drawer footer, instead of over the page. */
  contained?: FieldFlag;
  /** What the actions apply to, for example "3 selected". Screen readers announce a change. */
  message?: ReactNode;
  /** The commands. */
  action?: ReactNode;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
}
/** A bar of commands for a temporary state, such as a selection. */
export function SdQuickAction({ opened, contained, message, action, ...props }: SdQuickActionProps) {
  const visible = fieldFlag(opened);
  return (
    <div
      className="sd-quick-action"
      role="group"
      aria-label={props['aria-label']}
      data-opened={visible}
      data-contained={fieldFlag(contained)}
      inert={!visible}
    >
      <div className="sd-quick-action__message" role="status">
        {message}
      </div>
      {action && <div className="sd-quick-action__action">{action}</div>}
    </div>
  );
}
