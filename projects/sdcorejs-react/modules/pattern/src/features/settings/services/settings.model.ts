// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/settings), MIT.
/** The settings of the store: one record, without a list. */
export interface SettingsDto {
  readonly storeName: string;
  readonly hotline: string;
  readonly address: string;
  readonly currency: string;
  readonly orderPrefix: string;
  readonly autoConfirm: boolean;
  /** Null: no warning about the stock. */
  readonly lowStockThreshold: number | null;
  readonly emailNotify: boolean;
  readonly smsNotify: boolean;
  readonly notifyEmail: string;
  /** Null only while the user types. */
  readonly sessionMinutes: number | null;
  readonly twoFactor: boolean;
  readonly updatedAt: string;
}

export type SettingsSaveReq = Omit<SettingsDto, 'updatedAt'>;
