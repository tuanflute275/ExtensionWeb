import type { ApiCaptureEntry } from '@core/types';

export interface ReplayResult {
  ok: boolean;
  status?: number;
  message: string;
}

const BODYLESS_METHODS = new Set(['GET', 'HEAD']);

/** Re-issues a captured request for real via `fetch`, so "Replay" reflects the page's actual current state. */
export async function replay(entry: ApiCaptureEntry): Promise<ReplayResult> {
  const method = entry.method.toUpperCase();

  try {
    const response = await fetch(entry.url, {
      method: entry.method,
      headers: entry.requestHeaders,
      body: BODYLESS_METHODS.has(method) ? undefined : (entry.requestBody ?? undefined),
    });

    return {
      ok: response.ok,
      status: response.status,
      message: `Replayed: ${response.status} ${response.statusText}`.trim(),
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error ? `Replay failed: ${err.message}` : 'Replay failed: network error',
    };
  }
}
