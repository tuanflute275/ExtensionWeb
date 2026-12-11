import type { DomainRule } from '@/types';

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);
export const MAX_URL_LENGTH = 4096;

export class UrlError extends Error {}

/**
 * Parses and validates a user supplied URL. Only http(s) is accepted, so
 * javascript:, data:, file:, chrome: and similar protocols are rejected.
 * A missing scheme defaults to https.
 */
export function parseSafeUrl(input: string): URL {
  const raw = input.trim();
  if (!raw) throw new UrlError('Vui lòng nhập URL');
  if (raw.length > MAX_URL_LENGTH) throw new UrlError('URL quá dài');
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\s]/.test(raw)) throw new UrlError('URL chứa ký tự không hợp lệ');
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw);
  // "host:8080/..." looks like a scheme; treat "word:digits" as host:port.
  const looksLikeHostPort = /^[^/:]+:\d+(\/|$)/.test(raw);
  const candidate = hasScheme && !looksLikeHostPort ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    throw new UrlError('URL không hợp lệ');
  }
  if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
    throw new UrlError(`Giao thức "${url.protocol}" không được phép (chỉ http và https)`);
  }
  if (!url.hostname) throw new UrlError('URL không có tên miền');
  return url;
}

export function isSafeUrl(input: string): boolean {
  try {
    parseSafeUrl(input);
    return true;
  } catch {
    return false;
  }
}

export function normalizeUrl(input: string): string {
  return parseSafeUrl(input).toString();
}

export function normalizeHostname(h: string): string {
  return h.toLowerCase().replace(/\.$/, '');
}

export function getDomain(input: string): string {
  try {
    return normalizeHostname(parseSafeUrl(input).hostname);
  } catch {
    return '';
  }
}

/** Key used for duplicate detection: ignores hash, bare trailing slash and hostname case. */
export function dedupeKey(input: string): string {
  try {
    const u = parseSafeUrl(input);
    u.hash = '';
    let s = u.toString();
    if (u.pathname === '/' && !u.search && s.endsWith('/')) s = s.slice(0, -1);
    return s;
  } catch {
    return input.trim();
  }
}

export interface ParsedDomain {
  hostname: string;
  /** Includes the port when one was given. */
  host: string;
  port: string;
  /** Present only when the user typed a scheme (e.g. https://web.com). */
  protocol?: 'http:' | 'https:';
}

/**
 * Parses a domain-rule field ("web.vn", "https://web.com", "web.com:8080").
 * Paths, queries and credentials are rejected so a rule only ever swaps the host.
 */
export function parseDomainInput(input: string): ParsedDomain {
  const raw = input.trim();
  if (!raw) throw new UrlError('Vui lòng nhập tên miền');
  const hasScheme = /^https?:\/\//i.test(raw);
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(raw) && !hasScheme) {
    throw new UrlError('Chỉ cho phép http và https');
  }
  if (/^(javascript|data|vbscript|file|blob):/i.test(raw)) throw new UrlError('Giao thức không được phép');
  let url: URL;
  try {
    url = new URL(hasScheme ? raw : `https://${raw}`);
  } catch {
    throw new UrlError('Tên miền không hợp lệ');
  }
  if (url.username || url.password) throw new UrlError('Tên miền không được chứa tài khoản/mật khẩu');
  if ((url.pathname !== '/' && url.pathname !== '') || url.search || url.hash) {
    throw new UrlError('Chỉ nhập tên miền, không kèm đường dẫn, query hay hash');
  }
  const hostname = normalizeHostname(url.hostname);
  if (!hostname || !/^[a-z0-9.\-[\]:]+$/.test(hostname)) throw new UrlError('Tên miền không hợp lệ');
  return {
    hostname,
    host: url.port ? `${hostname}:${url.port}` : hostname,
    port: url.port,
    protocol: hasScheme ? (url.protocol as 'http:' | 'https:') : undefined,
  };
}

/** Exact hostname match – "web.vn" never matches "myweb.vn" or "web.vn.evil.com". */
export function ruleMatchesUrl(rule: Pick<DomainRule, 'sourceDomain'>, url: string): boolean {
  try {
    const src = parseDomainInput(rule.sourceDomain).hostname;
    return normalizeHostname(parseSafeUrl(url).hostname) === src;
  } catch {
    return false;
  }
}

/**
 * Rewrites only the host of `url` using the URL API. Path, query, hash,
 * credentials and (unless the target specifies one) port are preserved.
 * Returns null when the rule does not match or the result is unsafe.
 */
export function applyDomainRule(
  url: string,
  rule: Pick<DomainRule, 'sourceDomain' | 'targetDomain'>,
): string | null {
  if (!ruleMatchesUrl(rule, url)) return null;
  try {
    const u = parseSafeUrl(url);
    const target = parseDomainInput(rule.targetDomain);
    if (target.protocol) u.protocol = target.protocol;
    u.hostname = target.hostname;
    if (target.port) u.port = target.port;
    const out = u.toString();
    return isSafeUrl(out) ? out : null;
  } catch {
    return null;
  }
}
