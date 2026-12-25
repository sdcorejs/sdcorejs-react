import type { ReactNode } from 'react';

/** A sentence that explains what is above or below it. */
export function Help({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <div className="sd-form-builder__help">
      {icon}
      <span>{children}</span>
    </div>
  );
}
