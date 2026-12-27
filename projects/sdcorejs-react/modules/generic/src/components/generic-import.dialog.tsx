import { useMemo, type Ref } from 'react';
import { SdImportExcel, type SdImportExcelRef } from '../../../../components/import-excel/index.js';
import { useSdI18n } from '../../../../core/index.js';
import { useSdNotify } from '../../../../services/notify/index.js';
import type { SdGenericSchema } from '../models/index.js';
import { useGenericRuntime } from '../registry/generic.provider.js';
import { genericImportOption } from './generic-import.option.js';

export interface GenericImportDialogProps {
  ref?: Ref<SdImportExcelRef>;
  schema: SdGenericSchema;
  onImported: () => void;
}

export function GenericImportDialog({ ref, schema, onImported }: GenericImportDialogProps) {
  const { importer } = useGenericRuntime();
  const { t } = useSdI18n();
  const notify = useSdNotify();
  const option = useMemo(
    () => genericImportOption({ schema, importer, t, notify, onImported }),
    [schema, importer, t, notify, onImported],
  );
  return <SdImportExcel ref={ref} option={option} autoId="generic-import" />;
}
