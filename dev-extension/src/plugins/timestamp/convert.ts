import { format, formatDistanceToNow, fromUnixTime } from 'date-fns';

/** Real-world sanity window used by both the detector and the popup: years 2001-2100. */
export const UNIX_SECONDS_MIN = 978307200; // 2001-01-01T00:00:00Z
export const UNIX_SECONDS_MAX = 4102444800; // 2100-01-01T00:00:00Z
export const UNIX_MS_MIN = UNIX_SECONDS_MIN * 1000;
export const UNIX_MS_MAX = UNIX_SECONDS_MAX * 1000;

export interface TimestampConversion {
  date: Date;
  unixSeconds: number;
  unixMs: number;
  iso: string;
  utc: string;
  local: string;
  relative: string;
}

/**
 * Renders a Date as a UTC ISO-8601 string via date-fns' `format`, rather than the native
 * `toISOString`, by shifting the instant onto a Date whose local getters read as UTC
 * (date-fns has no built-in UTC-formatting mode without the separate date-fns-tz package).
 */
function formatIso8601(date: Date): string {
  const shifted = new Date(date.getTime() + date.getTimezoneOffset() * 60000);
  return format(shifted, "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'");
}

export function buildConversion(date: Date): TimestampConversion {
  return {
    date,
    unixSeconds: Math.floor(date.getTime() / 1000),
    unixMs: date.getTime(),
    iso: formatIso8601(date),
    utc: date.toUTCString(),
    local: date.toLocaleString(),
    relative: formatDistanceToNow(date, { addSuffix: true }),
  };
}

export type SeedKind = 'unix-seconds' | 'unix-ms' | 'iso' | 'unknown';

/** Classifies a trimmed seed string as unix-seconds / unix-ms / ISO-8601 / unknown. */
export function detectSeedKind(raw: string): SeedKind {
  const trimmed = raw.trim();
  if (/^-?\d{13}$/.test(trimmed)) return 'unix-ms';
  if (/^-?\d{10}$/.test(trimmed)) return 'unix-seconds';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(trimmed)) return 'iso';
  return 'unknown';
}

/**
 * Parses free-form seed text (from a detector match, command seed, or manual typing) into a
 * Date, auto-detecting unix-seconds / unix-ms / ISO-8601. Falls back to a digit-count
 * heuristic for other bare numeric strings, and to native `Date` parsing as a last resort.
 * Returns null for anything that doesn't resolve to a valid date, rather than throwing.
 */
export function parseTimestampInput(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const kind = detectSeedKind(trimmed);
  if (kind === 'unix-ms') {
    const n = Number(trimmed);
    if (!Number.isFinite(n)) return null;
    const date = new Date(n);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (kind === 'unix-seconds') {
    const n = Number(trimmed);
    if (!Number.isFinite(n)) return null;
    const date = fromUnixTime(n);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  // Any other bare integer: guess unit from digit count (ms timestamps are ~13 digits).
  if (/^-?\d+$/.test(trimmed)) {
    const n = Number(trimmed);
    if (!Number.isFinite(n)) return null;
    const digitCount = trimmed.replace('-', '').length;
    const date = digitCount >= 13 ? new Date(n) : fromUnixTime(n);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
