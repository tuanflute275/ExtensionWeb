import { describe, expect, it } from 'vitest';
import type { ApiCaptureEntry } from '@core/types';
import { decodeJwt } from '@plugins/jwt/decode';
import { jwtDetector } from '@plugins/jwt/detector';
import { toCurl } from '@plugins/api-inspector/curl';
import { buildExports, generateCandidates, isDynamicToken } from '@plugins/selector/generate';
import { ALL_PLUGINS } from '@plugins/index';

const b64url = (obj: unknown): string =>
  Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
const TOKEN = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: '1', name: 'Tú' })}.sig`;

describe('plugin registry', () => {
  it('has unique ids and a popup or detector for each plugin', () => {
    const ids = ALL_PLUGINS.map((p) => p.metadata.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of ALL_PLUGINS) expect(p.PopupComponent).toBeDefined();
  });
});

describe('jwt', () => {
  it('decodes header and UTF-8 payload', () => {
    const decoded = decodeJwt(TOKEN);
    expect(decoded?.header).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(decoded?.payload).toEqual({ sub: '1', name: 'Tú' });
  });
  it('rejects garbage and detects real tokens only', () => {
    expect(decodeJwt('not.a.jwt')).toBeNull();
    expect(jwtDetector.detect({ text: 'com.example.package.name' })).toHaveLength(0);
    expect(jwtDetector.detect({ text: `token: ${TOKEN}` })).toHaveLength(1);
  });
});

describe('api-inspector curl', () => {
  it('escapes single quotes and includes headers/body', () => {
    const entry = {
      method: 'POST',
      url: 'https://x.test/a',
      requestHeaders: { 'Content-Type': 'application/json' },
      requestBody: `{"a":"it's"}`,
    } as unknown as ApiCaptureEntry;
    const curl = toCurl(entry);
    expect(curl).toContain('-X POST');
    expect(curl).toContain("'Content-Type: application/json'");
    expect(curl).toContain(`'{"a":"it'\\''s"}'`);
  });
});

describe('selector generator', () => {
  it('flags dynamic ids', () => {
    expect(isDynamicToken('btn-20481')).toBe(true);
    expect(isDynamicToken('css-1a2b3c4d')).toBe(true);
    expect(isDynamicToken('submit')).toBe(false);
  });
  it('prefers data-testid and builds exports', () => {
    document.body.innerHTML =
      '<div><button data-testid="save" id="x">Save</button><button>Other</button></div>';
    const el = document.querySelector('[data-testid="save"]')!;
    const [best] = generateCandidates(el);
    expect(best?.strategy).toBe('data-testid');
    expect(best?.qualityScore).toBeGreaterThanOrEqual(90);
    expect(buildExports(best!).playwright).toBe('page.locator("[data-testid=\\"save\\"]")');
  });
});
