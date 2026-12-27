// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/configurations), MIT.

/** What the host configures when it mounts the pattern screens with `SdPatternProvider`. */
export interface SdPatternConfiguration {
  /**
   * Answer `apiBaseUrl` requests from the built-in mock API (seeded data, latency, simulated errors).
   * `false`: the feature services call a real API at `apiBaseUrl`, with the `api` of `SdServicesProvider`.
   * @defaultValue true
   */
  readonly mockApi?: boolean;
  /** Base URL of the pattern API, root-relative or absolute HTTP(S), no query or hash. @defaultValue '/pattern-api' */
  readonly apiBaseUrl?: string;
  /** Latency of every mock response in milliseconds; the toolbar can change it. @defaultValue 400 */
  readonly latencyMs?: number;
  /** Where the mock API keeps created, updated and deleted records. @defaultValue 'session' (sessionStorage) */
  readonly storage?: 'session' | 'none';
  /**
   * Address to open when a role has no permission for a pattern screen. Without it `renderFailure` of `SdPatternRoutes`
   * draws a message in its place.
   */
  readonly forbiddenUrl?: string;
}

/** Resolved values; internal to the module, the host uses `SdPatternProvider`. */
export interface SdPatternResolvedConfiguration {
  readonly mockApi: boolean;
  readonly apiBaseUrl: string;
  readonly latencyMs: number;
  readonly storage: 'session' | 'none';
  readonly forbiddenUrl: string | null;
}

export function resolvePatternConfiguration(
  configuration: SdPatternConfiguration = {},
): SdPatternResolvedConfiguration {
  return {
    mockApi: configuration.mockApi ?? true,
    apiBaseUrl: normalizeBaseUrl(configuration.apiBaseUrl ?? '/pattern-api'),
    latencyMs: Math.max(0, configuration.latencyMs ?? 400),
    storage: configuration.storage ?? 'session',
    forbiddenUrl: configuration.forbiddenUrl ?? null,
  };
}

function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim();
  const rootRelative = trimmed.startsWith('/') && !trimmed.startsWith('//');
  if (!rootRelative && !/^https?:\/\//i.test(trimmed))
    throw new Error('SdPatternProvider: apiBaseUrl must be a root-relative or HTTP(S) URL.');
  if (trimmed.includes('?') || trimmed.includes('#'))
    throw new Error('SdPatternProvider: apiBaseUrl must not contain a query or a hash.');
  return trimmed.replace(/\/+$/, '') || '/';
}
