// Adapted from SDCoreJS Angular v19 at 085d4788d (components/quick-action/src/selection-bar), MIT.
import { useSdI18n } from '../../../core/index.js';
import { SdButton, SdButtonItem } from '../../button/index.js';
import { GlyphCircleCheck, GlyphEllipsis, GlyphX } from '../../icon/src/lucide.js';
import type { SdTreeSelectionAction } from './tree.types.js';

/** Actions that show as buttons. The others go into a menu. */
const direct = 2;

/** The bar for the selected items. It stays at the bottom of the scroll area while the tree scrolls. */
export function SelectionBar<T>({
  message,
  actions,
  items,
  autoId,
  onClear,
}: {
  message: string;
  actions: readonly SdTreeSelectionAction<T>[];
  items: T[];
  autoId?: string;
  onClear: () => void;
}) {
  const { t } = useSdI18n();
  const key = (name: string | number) => (autoId ? `${autoId}-${name}` : undefined);
  const more = actions.slice(direct);
  return (
    <div className="sd-tree__bar">
      <div className="sd-tree__bar-frame">
        <div className="sd-tree__bar-message" role="status">
          <span className="sd-tree__bar-icon" aria-hidden="true">
            <GlyphCircleCheck />
          </span>
          <span>{message}</span>
        </div>
        <div className="sd-tree__bar-actions">
          {actions.slice(0, direct).map((action, index) => (
            <SdButton
              key={index}
              size="sm"
              type={action.type ?? 'light'}
              color={action.color}
              title={action.title}
              tooltip={action.tooltip}
              prefixIcon={action.icon}
              fontSet={action.fontSet}
              autoId={key('selection-action-' + index)}
              onClick={() => action.click(items)}
            />
          ))}
          {more.length > 0 && (
            <SdButton
              size="sm"
              title={t('core.component.table.selector-action.more')}
              suffixIcon={<GlyphEllipsis />}
              autoId={key('more-actions')}
            >
              {more.map((action, index) => (
                <SdButtonItem
                  key={index}
                  prefixIcon={action.icon}
                  fontSet={action.fontSet}
                  color={action.color}
                  tooltip={action.tooltip}
                  autoId={key('selection-action-' + (direct + index))}
                  onClick={() => action.click(items)}
                >
                  {action.title}
                </SdButtonItem>
              ))}
            </SdButton>
          )}
        </div>
        <button
          type="button"
          className="sd-tree__bar-clear"
          aria-label={t('core.component.table.clear-selection')}
          data-autoid={autoId ? `components-button-${autoId}-clear-selection` : undefined}
          onClick={onClear}
        >
          <GlyphX aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
