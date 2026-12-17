import { useSdServices } from '../provider.js';
import type { SdNotifyService } from './notify.service.js';

/** Show short messages from the nearest SdServicesProvider. */
export function useSdNotify(): SdNotifyService {
  return useSdServices().notify;
}
