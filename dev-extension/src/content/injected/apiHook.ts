/**
 * Runs in the page's MAIN world (see manifest.config.ts) so it can patch the page's *real*
 * `window.fetch` and `XMLHttpRequest` — patching them from the isolated content-script world
 * would only affect a copy nobody calls. Captured entries are handed off to the isolated
 * world via a DOM CustomEvent (the one channel both worlds share) — see
 * `content/injected/listenForApiCaptures.ts` for the receiving end.
 *
 * Kept dependency-free and outside the `@core` graph on purpose: this file ships to every
 * page load in the MAIN world, so it must not pull in chrome.* APIs (unavailable there) or
 * any of the React/plugin bundle.
 */

const CAPTURE_EVENT = 'devlens:api-capture';
const MAX_BODY_CHARS = 200_000;
const already = '__devlensApiHookInstalled__';

interface CapturedEntry {
  id: string;
  kind: 'fetch' | 'xhr';
  method: string;
  url: string;
  status: number | null;
  statusText: string | null;
  startedAt: number;
  durationMs: number | null;
  requestHeaders: Record<string, string>;
  responseHeaders: Record<string, string>;
  requestBody: string | null;
  responseBody: string | null;
  error: string | null;
  pageUrl: string;
}

function makeId(): string {
  // crypto.randomUUID() requires a secure context — this hook also runs on plain http pages.
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function truncate(text: string): string {
  return text.length > MAX_BODY_CHARS ? `${text.slice(0, MAX_BODY_CHARS)}\n…[truncated]` : text;
}

function emit(entry: CapturedEntry): void {
  window.dispatchEvent(new CustomEvent(CAPTURE_EVENT, { detail: entry }));
}

function headersToObject(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

function installFetchHook(): void {
  const originalFetch = window.fetch;
  if (!originalFetch) return;

  window.fetch = async function devlensPatchedFetch(
    ...args: Parameters<typeof fetch>
  ): Promise<Response> {
    const [input, init] = args;
    const startedAt = Date.now();
    const method = (
      init?.method ?? (input instanceof Request ? input.method : 'GET')
    ).toUpperCase();
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

    let requestBody: string | null = null;
    const rawBody = init?.body;
    if (typeof rawBody === 'string') requestBody = truncate(rawBody);
    else if (rawBody != null) requestBody = '[non-text request body]';

    const requestHeaders: Record<string, string> = {};
    try {
      if (init?.headers instanceof Headers)
        Object.assign(requestHeaders, headersToObject(init.headers));
      else if (Array.isArray(init?.headers))
        Object.assign(requestHeaders, Object.fromEntries(init.headers));
      else if (init?.headers && typeof init.headers === 'object')
        Object.assign(requestHeaders, init.headers);
    } catch {
      // best-effort only — a malformed headers shape shouldn't break the real request.
    }

    try {
      const response = await originalFetch.apply(this, args);
      const durationMs = Date.now() - startedAt;
      let responseBody: string | null = null;
      try {
        responseBody = truncate(await response.clone().text());
      } catch {
        responseBody = '[unreadable response body]';
      }
      emit({
        id: makeId(),
        kind: 'fetch',
        method,
        url,
        status: response.status,
        statusText: response.statusText,
        startedAt,
        durationMs,
        requestHeaders,
        responseHeaders: headersToObject(response.headers),
        requestBody,
        responseBody,
        error: null,
        pageUrl: window.location.href,
      });
      return response;
    } catch (error) {
      emit({
        id: makeId(),
        kind: 'fetch',
        method,
        url,
        status: null,
        statusText: null,
        startedAt,
        durationMs: Date.now() - startedAt,
        requestHeaders,
        responseHeaders: {},
        requestBody,
        responseBody: null,
        error: error instanceof Error ? error.message : String(error),
        pageUrl: window.location.href,
      });
      throw error;
    }
  };
}

interface XhrState {
  method: string;
  url: string;
  startedAt: number;
  requestHeaders: Record<string, string>;
  requestBody: string | null;
}

const xhrState = new WeakMap<XMLHttpRequest, XhrState>();

function installXhrHook(): void {
  const OriginalOpen = XMLHttpRequest.prototype.open;
  const OriginalSend = XMLHttpRequest.prototype.send;
  const OriginalSetHeader = XMLHttpRequest.prototype.setRequestHeader;

  XMLHttpRequest.prototype.open = function devlensOpen(
    this: XMLHttpRequest,
    method: string,
    url: string | URL,
    async?: boolean,
    username?: string | null,
    password?: string | null,
  ) {
    xhrState.set(this, {
      method: method.toUpperCase(),
      url: url.toString(),
      startedAt: 0,
      requestHeaders: {},
      requestBody: null,
    });
    // `async` defaults to true per spec when the caller omits it — TS's overload
    // resolution for Function.prototype.call only exposes the 5-arg open() signature,
    // so we always call that form rather than branching on arguments.length.
    return OriginalOpen.call(this, method, url, async ?? true, username, password);
  };

  XMLHttpRequest.prototype.setRequestHeader = function devlensSetHeader(
    this: XMLHttpRequest,
    name: string,
    value: string,
  ) {
    const state = xhrState.get(this);
    if (state) state.requestHeaders[name] = value;
    return OriginalSetHeader.call(this, name, value);
  };

  XMLHttpRequest.prototype.send = function devlensSend(
    this: XMLHttpRequest,
    body?: Document | XMLHttpRequestBodyInit | null,
  ) {
    const state = xhrState.get(this);
    if (state) {
      state.startedAt = Date.now();
      state.requestBody =
        typeof body === 'string' ? truncate(body) : body != null ? '[non-text request body]' : null;
    }

    this.addEventListener('loadend', () => {
      const current = xhrState.get(this);
      if (!current) return;
      let responseBody: string | null = null;
      try {
        responseBody = truncate(String(this.responseText));
      } catch {
        responseBody = '[non-text response]';
      }
      const responseHeaders: Record<string, string> = {};
      this.getAllResponseHeaders()
        .trim()
        .split(/[\r\n]+/)
        .forEach((line) => {
          const idx = line.indexOf(':');
          if (idx > 0) responseHeaders[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
        });

      emit({
        id: makeId(),
        kind: 'xhr',
        method: current.method,
        url: current.url,
        status: this.status || null,
        statusText: this.statusText || null,
        startedAt: current.startedAt,
        durationMs: current.startedAt ? Date.now() - current.startedAt : null,
        requestHeaders: current.requestHeaders,
        responseHeaders,
        requestBody: current.requestBody,
        responseBody,
        error: this.status === 0 ? 'Network error or request blocked' : null,
        pageUrl: window.location.href,
      });
    });

    return OriginalSend.call(this, body ?? null);
  };
}

(function install(): void {
  const win = window as unknown as Record<string, boolean>;
  if (win[already]) return;
  win[already] = true;
  installFetchHook();
  installXhrHook();
})();
