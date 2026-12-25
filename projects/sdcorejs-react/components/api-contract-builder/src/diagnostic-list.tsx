// Adapted from SDCoreJS Angular v19 at 085d4788d (components/api-contract-builder/src/components/api-contract-diagnostic-list), MIT.
import { useSdI18n } from '../../../core/index.js';
import { GlyphCircleAlert, GlyphCircleCheck, GlyphTriangleAlert } from '../../icon/src/lucide.js';
import type { SdApiContractDiagnostic } from './api-contract.model.js';
import { textsOf } from './node-list.js';

/** What is wrong with the contract. A line leads to the step where it can be repaired. */
export function DiagnosticList({
  diagnostics,
  autoId,
  onOpen,
}: {
  diagnostics: readonly SdApiContractDiagnostic[];
  autoId?: string;
  onOpen?: (diagnostic: SdApiContractDiagnostic) => void;
}) {
  const { t } = useSdI18n();
  const text = textsOf(t);
  const errors = diagnostics.filter(({ severity }) => severity === 'error').length;
  return (
    <div className="sd-acb-check" data-autoid={autoId}>
      <div className="sd-acb-check__summary" role="status">
        {diagnostics.length ? (
          <>
            <span data-severity="error">
              <GlyphCircleAlert /> {text('review.errors', { count: errors })}
            </span>
            <span data-severity="warning">
              <GlyphTriangleAlert /> {text('review.warnings', { count: diagnostics.length - errors })}
            </span>
          </>
        ) : (
          <span data-severity="ok">
            <GlyphCircleCheck /> {text('review.valid')}
          </span>
        )}
      </div>
      {!!diagnostics.length && (
        <ul>
          {diagnostics.map((diagnostic, index) => {
            const { severity, code, path, message } = diagnostic;
            const content = (
              <>
                {severity === 'error' ? <GlyphCircleAlert /> : <GlyphTriangleAlert />}
                <span className="sd-acb-check__path">{path || '(contract)'}</span>
                <span className="sd-acb-check__message">{message}</span>
                <span className="sd-acb-check__code">{code}</span>
              </>
            );
            return (
              <li key={`${code}|${path}|${index}`} data-severity={severity} data-code={code}>
                {onOpen ? (
                  <button
                    type="button"
                    className="sd-acb-check__line"
                    data-autoid={autoId && `${autoId}-goto-${index}`}
                    onClick={() => onOpen(diagnostic)}
                  >
                    {content}
                  </button>
                ) : (
                  <div className="sd-acb-check__line">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
