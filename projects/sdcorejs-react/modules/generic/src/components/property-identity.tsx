// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/components/property-identity), MIT.
import type { ReactNode } from 'react';
import { useSdI18n } from '../../../../core/index.js';
import { SdTooltip } from '../../../../directives/index.js';
import { SD_DATA_TYPE_LABEL_KEY, SdIcon, sdDataTypeIcon } from '../../../icon/index.js';
import { sdGenericPropertyIconKey } from '../core/index.js';
import type { SdGenericProperty } from '../models/index.js';

/** What a row of the configuration is about: the icon of its data type, a label or a checkbox, and the key below it. */
export function PropertyIdentity({
  property,
  children,
}: {
  property: SdGenericProperty;
  children: ReactNode;
}) {
  const { t } = useSdI18n();
  const key = sdGenericPropertyIconKey(property);
  // The schema of the backend is not checked, so there can be a data type without a name here.
  const name = key ? t(SD_DATA_TYPE_LABEL_KEY[key]) : String(property.dataType);
  return (
    <div className="sd-generic-identity">
      <SdTooltip content={name}>
        <span className="sd-generic-identity__icon">
          <SdIcon size="sm" name={sdDataTypeIcon(key)} ariaLabel={name} />
        </span>
      </SdTooltip>
      <div className="sd-generic-identity__text">
        {children}
        <span className="sd-generic-identity__key">{property.key}</span>
      </div>
    </div>
  );
}
