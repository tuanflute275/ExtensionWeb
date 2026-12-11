import { describe, expect, it } from 'vitest';
import { applyDomainRule, dedupeKey, parseDomainInput, parseSafeUrl, ruleMatchesUrl } from '@/utils/url';

const rule = { sourceDomain: 'web.vn', targetDomain: 'web.com' };

describe('parseSafeUrl', () => {
  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'data:text/html,<script>1</script>',
    'file:///etc/passwd',
    'chrome://settings',
    'vbscript:x',
    'https://exa mple.com',
    '',
  ])('rejects %s', (u) => {
    expect(() => parseSafeUrl(u)).toThrow();
  });

  it('accepts http(s) and defaults to https', () => {
    expect(parseSafeUrl('http://a.com').protocol).toBe('http:');
    expect(parseSafeUrl('a.com/x').protocol).toBe('https:');
    expect(parseSafeUrl('localhost:3000/x').hostname).toBe('localhost');
  });
});

describe('applyDomainRule', () => {
  it('keeps path, query and hash', () => {
    expect(applyDomainRule('https://web.vn/article/123?page=2#top', rule)).toBe('https://web.com/article/123?page=2#top');
  });

  it('is case-insensitive for the host and keeps credentials/port', () => {
    expect(applyDomainRule('https://WEB.vn:8443/a', rule)).toBe('https://web.com:8443/a');
  });

  it('does not touch lookalike domains', () => {
    for (const u of [
      'https://myweb.vn/a',
      'https://web.vn.evil.com/a',
      'https://sub.web.vn/a',
      'https://evil.com/?u=https://web.vn/a',
      'https://evil.com/web.vn',
      'https://web.vn@evil.com/a',
    ]) {
      expect(applyDomainRule(u, rule)).toBeNull();
    }
  });

  it('does not replace occurrences of the domain inside path/query', () => {
    expect(applyDomainRule('https://web.vn/redirect?to=web.vn&x=web.vn', rule)).toBe('https://web.com/redirect?to=web.vn&x=web.vn');
  });

  it('honours scheme and port given in the target', () => {
    expect(applyDomainRule('http://web.vn/a', { sourceDomain: 'web.vn', targetDomain: 'https://web.com' })).toBe('https://web.com/a');
    expect(applyDomainRule('https://web.vn/a', { sourceDomain: 'web.vn', targetDomain: 'web.com:8080' })).toBe('https://web.com:8080/a');
  });

  it('refuses dangerous targets', () => {
    expect(() => parseDomainInput('javascript:alert(1)')).toThrow();
    expect(() => parseDomainInput('web.com/path')).toThrow();
    expect(() => parseDomainInput('ftp://web.com')).toThrow();
    expect(() => parseDomainInput('user:pw@web.com')).toThrow();
  });

  it('ruleMatchesUrl is exact', () => {
    expect(ruleMatchesUrl(rule, 'https://web.vn')).toBe(true);
    expect(ruleMatchesUrl(rule, 'https://web.vn.')).toBe(true);
    expect(ruleMatchesUrl(rule, 'https://www.web.vn')).toBe(false);
  });
});

describe('dedupeKey', () => {
  it('ignores hash, bare trailing slash and host case', () => {
    expect(dedupeKey('https://A.com/#x')).toBe(dedupeKey('https://a.com'));
    expect(dedupeKey('https://a.com/p?q=1')).not.toBe(dedupeKey('https://a.com/p?q=2'));
  });
});
