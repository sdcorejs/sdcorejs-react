// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/import), MIT.
import { useMemo } from 'react';
import { SdSelect } from '../../../../../../forms/select/index.js';
import { IMPORT_FIELDS, type ImportMapping } from '../services/import.model.js';

export interface MappingFormProps {
  /** The columns of the source. */
  columns: readonly string[];
  mapping: ImportMapping;
  onMappingChange: (mapping: ImportMapping) => void;
  showErrors: boolean;
}

/** The column of the source for each field. The code and the name need one. */
export function MappingForm({ columns, mapping, onMappingChange, showErrors }: MappingFormProps) {
  const items = useMemo(() => columns.map((value) => ({ value })), [columns]);
  return (
    <div className="sd-pattern-fields" data-flush="">
      {IMPORT_FIELDS.map(({ field, label, required }) => (
        <SdSelect
          key={field}
          label={label}
          items={items}
          valueField="value"
          displayField="value"
          required={required}
          autoId={'import-map-' + field}
          model={mapping[field]}
          inlineError={
            required && showErrors && !mapping[field] ? `Chọn cột cho ${label.toLowerCase()}.` : undefined
          }
          onModelChange={(value) =>
            onMappingChange({ ...mapping, [field]: typeof value === 'string' && value ? value : null })
          }
        />
      ))}
    </div>
  );
}
