import { useMemo } from 'react';
import { useSdConfiguration } from '../../core/index.js';
import { SdDateTimeService } from './date-time.service.js';
/** Resolve calendar conversions in the nearest provider's zone. */
export function useSdDateTime(): SdDateTimeService {
  const { timeZone } = useSdConfiguration();
  return useMemo(() => new SdDateTimeService(timeZone), [timeZone]);
}
