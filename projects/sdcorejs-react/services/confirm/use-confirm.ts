import { useSdServices } from '../provider.js';
import type { SdConfirmService } from './confirm.service.js';

/** Ask questions from the nearest SdServicesProvider. */
export function useSdConfirm(): SdConfirmService {
  return useSdServices().confirm;
}
