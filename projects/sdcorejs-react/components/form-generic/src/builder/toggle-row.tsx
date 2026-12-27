// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/inspector/toggle-row), MIT.
import { SdTooltip } from '../../../../directives/index.js';
import { SdSwitch } from '../../../../forms/switch/index.js';
import { GlyphInfo } from '../../../icon/src/lucide.js';

/** A switch at the end of a line with its label at the start, so all switches of a panel are in one column. */
export function ToggleRow({
  label,
  hint,
  model,
  onChange,
}: {
  label: string;
  hint?: string;
  model: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <div className="sd-form-builder__toggle">
      {/* The text only makes the target larger. The switch itself has the name, the focus and the keys. */}
      <span className="sd-form-builder__toggle-label" aria-hidden="true" onClick={() => onChange(!model)}>
        {label}
      </span>
      {hint && (
        <SdTooltip content={hint}>
          <button type="button" className="sd-form-builder__hint" aria-label={hint}>
            <GlyphInfo />
          </button>
        </SdTooltip>
      )}
      <SdSwitch size="sm" aria-label={label} model={model} onModelChange={(on) => onChange(!!on)} />
    </div>
  );
}
