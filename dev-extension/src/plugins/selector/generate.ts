import type { SelectorCandidate, SelectorExport } from '@core/types';

const TEST_ATTRS = ['data-testid', 'data-test-id', 'data-test', 'data-cy', 'data-qa'] as const;

/** Heuristic: ids that look machine-generated (long digit runs, long hex, react `:r1:`, css-module hashes). */
export function isDynamicToken(value: string): boolean {
  return (
    /\d{4,}/.test(value) ||
    /^:r?[0-9a-z]{1,3}:$/i.test(value) ||
    /[a-f0-9]{8,}/i.test(value) ||
    /^(css|sc|jsx|svelte)-[a-z0-9]+/i.test(value)
  );
}

function esc(value: string): string {
  return typeof CSS !== 'undefined' && CSS.escape
    ? CSS.escape(value)
    : value.replace(/([^\w-])/g, '\\$1');
}

function quote(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function xpathLiteral(value: string): string {
  if (!value.includes("'")) return `'${value}'`;
  if (!value.includes('"')) return `"${value}"`;
  return `concat(${value
    .split("'")
    .map((p) => `'${p}'`)
    .join(`, "'", `)})`;
}

function tag(el: Element): string {
  return el.tagName.toLowerCase();
}

function countCss(css: string): number {
  try {
    return document.querySelectorAll(css).length;
  } catch {
    return 0;
  }
}

function countXpath(xpath: string): number {
  try {
    return document.evaluate(xpath, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null)
      .snapshotLength;
  } catch {
    return 0;
  }
}

function indexAmongSameTag(node: Element): { index: number; total: number } {
  const parent = node.parentElement;
  if (!parent) return { index: 1, total: 1 };
  const same = Array.from(parent.children).filter((c) => c.tagName === node.tagName);
  return { index: same.indexOf(node) + 1, total: same.length };
}

function cssPath(el: Element): string {
  const parts: string[] = [];
  let node: Element | null = el;
  while (node && node !== document.documentElement) {
    if (node.id && !isDynamicToken(node.id) && countCss(`#${esc(node.id)}`) === 1) {
      parts.unshift(`#${esc(node.id)}`);
      break;
    }
    let part = tag(node);
    const { index, total } = indexAmongSameTag(node);
    if (total > 1) part += `:nth-of-type(${index})`;
    parts.unshift(part);
    node = node.parentElement;
  }
  return parts.join(' > ');
}

export function xpathPath(el: Element): string {
  const parts: string[] = [];
  let node: Element | null = el;
  while (node) {
    let part = tag(node);
    const { index, total } = indexAmongSameTag(node);
    if (total > 1) part += `[${index}]`;
    parts.unshift(part);
    node = node.parentElement;
  }
  return '/' + parts.join('/');
}

function scoreFor(base: number, matches: number, warnings: string[]): number {
  if (matches === 0) {
    warnings.push('Selector does not match the element.');
    return 0;
  }
  if (matches > 1) {
    warnings.push(`Matches ${matches} elements on the page (not unique).`);
    return Math.max(10, base - 30);
  }
  return base;
}

/** Returns ranked selector candidates for `el`, best first. */
export function generateCandidates(el: Element): SelectorCandidate[] {
  const out: SelectorCandidate[] = [];
  const t = tag(el);

  for (const attr of TEST_ATTRS) {
    const v = el.getAttribute(attr);
    if (v) {
      const css = `[${attr}=${quote(v)}]`;
      const warnings: string[] = [];
      out.push({
        strategy: 'data-testid',
        css,
        xpath: `//*[@${attr}=${xpathLiteral(v)}]`,
        qualityScore: scoreFor(98, countCss(css), warnings),
        warnings,
      });
      break;
    }
  }

  const aria = el.getAttribute('aria-label');
  if (aria) {
    const css = `${t}[aria-label=${quote(aria)}]`;
    const warnings: string[] = [];
    out.push({
      strategy: 'aria-label',
      css,
      xpath: `//${t}[@aria-label=${xpathLiteral(aria)}]`,
      qualityScore: scoreFor(90, countCss(css), warnings),
      warnings,
    });
  }

  const role = el.getAttribute('role');
  if (role) {
    const css = `${t}[role=${quote(role)}]`;
    const warnings: string[] = [];
    out.push({
      strategy: 'role',
      css,
      xpath: `//${t}[@role=${xpathLiteral(role)}]`,
      qualityScore: scoreFor(70, countCss(css), warnings),
      warnings,
    });
  }

  const name = el.getAttribute('name');
  if (name) {
    const css = `${t}[name=${quote(name)}]`;
    const warnings: string[] = [];
    out.push({
      strategy: 'name',
      css,
      xpath: `//${t}[@name=${xpathLiteral(name)}]`,
      qualityScore: scoreFor(85, countCss(css), warnings),
      warnings,
    });
  }

  if (el.id) {
    const css = `#${esc(el.id)}`;
    const warnings: string[] = [];
    let base = 92;
    if (isDynamicToken(el.id)) {
      base = 35;
      warnings.push('Id looks auto-generated and may change between page loads.');
    }
    out.push({
      strategy: 'id-stable',
      css,
      xpath: `//*[@id=${xpathLiteral(el.id)}]`,
      qualityScore: scoreFor(base, countCss(css), warnings),
      warnings,
    });
  }

  const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ');
  if (text && text.length <= 50 && el.children.length === 0) {
    const xpath = `//${t}[normalize-space(.)=${xpathLiteral(text)}]`;
    const warnings: string[] = ['Text-based selectors break when copy or language changes.'];
    out.push({
      strategy: 'text',
      xpath,
      qualityScore: scoreFor(55, countXpath(xpath), warnings),
      warnings,
    });
  }

  const css = cssPath(el);
  const cssWarnings: string[] = [];
  const positional = css.includes(':nth-of-type');
  if (positional) cssWarnings.push('Position-based; breaks if siblings are reordered.');
  out.push({
    strategy: 'css-path',
    css,
    qualityScore: scoreFor(positional ? 40 : 60, countCss(css), cssWarnings),
    warnings: cssWarnings,
  });

  const xp = xpathPath(el);
  const xpWarnings = ['Absolute XPath; very brittle.'];
  out.push({
    strategy: 'xpath-path',
    xpath: xp,
    qualityScore: scoreFor(30, countXpath(xp), xpWarnings),
    warnings: xpWarnings,
  });

  return out.sort((a, b) => b.qualityScore - a.qualityScore);
}

/** Builds code snippets for every supported framework from a single candidate. */
export function buildExports(candidate: SelectorCandidate): SelectorExport {
  const css = candidate.css ?? '';
  const xpath = candidate.xpath ?? '';
  const useCss = css !== '';
  const q = JSON.stringify(useCss ? css : xpath);
  return {
    css,
    xpath,
    javascript: useCss
      ? `document.querySelector(${q})`
      : `document.evaluate(${q}, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue`,
    playwright: useCss ? `page.locator(${q})` : `page.locator(${JSON.stringify('xpath=' + xpath)})`,
    cypress: useCss ? `cy.get(${q})` : `cy.xpath(${q}) // requires cypress-xpath`,
    puppeteer: useCss ? `await page.$(${q})` : `await page.$(${JSON.stringify('xpath/' + xpath)})`,
    seleniumJava: useCss
      ? `driver.findElement(By.cssSelector(${q}))`
      : `driver.findElement(By.xpath(${q}))`,
    seleniumCSharp: useCss
      ? `driver.FindElement(By.CssSelector(${q}))`
      : `driver.FindElement(By.XPath(${q}))`,
    robotFramework: useCss ? `css:${css}` : `xpath:${xpath}`,
  };
}
