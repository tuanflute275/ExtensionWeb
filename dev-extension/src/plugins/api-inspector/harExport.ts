import type { ApiCaptureEntry } from '@core/types';

interface HarHeader {
  name: string;
  value: string;
}

interface HarPostData {
  mimeType: string;
  text: string;
}

interface HarRequest {
  method: string;
  url: string;
  httpVersion: string;
  cookies: [];
  headers: HarHeader[];
  queryString: [];
  headersSize: number;
  bodySize: number;
  postData?: HarPostData;
}

interface HarContent {
  size: number;
  mimeType: string;
  text: string;
}

interface HarResponse {
  status: number;
  statusText: string;
  httpVersion: string;
  cookies: [];
  headers: HarHeader[];
  content: HarContent;
  redirectURL: string;
  headersSize: number;
  bodySize: number;
}

interface HarTimings {
  send: number;
  wait: number;
  receive: number;
}

interface HarEntry {
  startedDateTime: string;
  time: number;
  request: HarRequest;
  response: HarResponse;
  cache: Record<string, never>;
  timings: HarTimings;
}

export interface HarDocument {
  log: {
    version: string;
    creator: { name: string; version: string };
    entries: HarEntry[];
  };
}

function toHarHeaders(headers: Record<string, string>): HarHeader[] {
  return Object.entries(headers).map(([name, value]) => ({ name, value }));
}

function contentTypeOf(headers: Record<string, string>): string {
  const match = Object.entries(headers).find(([name]) => name.toLowerCase() === 'content-type');
  return match?.[1] ?? 'application/octet-stream';
}

function buildHarEntry(entry: ApiCaptureEntry): HarEntry {
  const request: HarRequest = {
    method: entry.method,
    url: entry.url,
    httpVersion: 'HTTP/1.1',
    cookies: [],
    headers: toHarHeaders(entry.requestHeaders),
    queryString: [],
    headersSize: -1,
    bodySize: -1,
    ...(entry.requestBody
      ? { postData: { mimeType: contentTypeOf(entry.requestHeaders), text: entry.requestBody } }
      : {}),
  };

  const response: HarResponse = {
    status: entry.status ?? 0,
    statusText: entry.statusText ?? '',
    httpVersion: 'HTTP/1.1',
    cookies: [],
    headers: toHarHeaders(entry.responseHeaders),
    content: {
      size: entry.responseBody?.length ?? 0,
      mimeType: contentTypeOf(entry.responseHeaders),
      text: entry.responseBody ?? '',
    },
    redirectURL: '',
    headersSize: -1,
    bodySize: -1,
  };

  return {
    startedDateTime: new Date(entry.startedAt).toISOString(),
    time: entry.durationMs ?? 0,
    request,
    response,
    cache: {},
    timings: { send: 0, wait: entry.durationMs ?? 0, receive: 0 },
  };
}

/** Builds a spec-shaped, valid minimal HAR 1.2 document from a set of captured requests. */
export function buildHar(entries: ApiCaptureEntry[]): HarDocument {
  return {
    log: {
      version: '1.2',
      creator: { name: 'DevLens', version: '1.0.0' },
      entries: entries.map(buildHarEntry),
    },
  };
}

/** Serializes `entries` as a HAR document and triggers a real browser file download. */
export function downloadHar(entries: ApiCaptureEntry[], filename: string): void {
  const json = JSON.stringify(buildHar(entries), null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  URL.revokeObjectURL(url);
}
