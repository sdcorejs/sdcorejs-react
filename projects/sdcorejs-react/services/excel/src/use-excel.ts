import { useMemo } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { SdExcelService } from './excel.service.js';

/** Excel files with messages in the language of the nearest SdCoreProvider. */
export function useSdExcel(): SdExcelService {
  const { t } = useSdI18n();
  return useMemo(() => new SdExcelService(t), [t]);
}
