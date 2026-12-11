export interface RgbColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface HslColor {
  h: number;
  s: number;
  l: number;
  a: number;
}

export interface HsvColor {
  h: number;
  s: number;
  v: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Parses `#rgb`, `#rgba`, `#rrggbb`, and `#rrggbbaa` into 0-255 components (+ 0-1 alpha). */
export function hexToRgb(hex: string): RgbColor | null {
  const cleaned = hex.trim().replace(/^#/, '');
  let r: number;
  let g: number;
  let b: number;
  let a = 1;

  if (cleaned.length === 3 || cleaned.length === 4) {
    const c0 = cleaned[0] ?? '0';
    const c1 = cleaned[1] ?? '0';
    const c2 = cleaned[2] ?? '0';
    r = parseInt(c0 + c0, 16);
    g = parseInt(c1 + c1, 16);
    b = parseInt(c2 + c2, 16);
    if (cleaned.length === 4) {
      const c3 = cleaned[3] ?? 'f';
      a = parseInt(c3 + c3, 16) / 255;
    }
  } else if (cleaned.length === 6 || cleaned.length === 8) {
    r = parseInt(cleaned.slice(0, 2), 16);
    g = parseInt(cleaned.slice(2, 4), 16);
    b = parseInt(cleaned.slice(4, 6), 16);
    if (cleaned.length === 8) {
      a = parseInt(cleaned.slice(6, 8), 16) / 255;
    }
  } else {
    return null;
  }

  if ([r, g, b, a].some((n) => Number.isNaN(n))) return null;
  return { r, g, b, a };
}

/** Formats an RgbColor back to `#rrggbb` (or `#rrggbbaa` when `includeAlpha` and translucent). */
export function rgbToHex(rgb: RgbColor, includeAlpha = false): string {
  const toHex = (n: number): string => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  const base = `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
  if (includeAlpha && rgb.a < 1) {
    return `${base}${toHex(rgb.a * 255)}`;
  }
  return base;
}

/** Standard RGB->HSL conversion (h in degrees 0-360, s/l as percentages 0-100). */
export function rgbToHsl({ r, g, b }: RgbColor): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l: Math.round(l * 100) };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  h *= 60;

  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

/** Standard RGB->HSV conversion (h in degrees 0-360, s/v as percentages 0-100). */
export function rgbToHsv({ r, g, b }: RgbColor): HsvColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const v = max;
  const s = max === 0 ? 0 : d / max;

  let h = 0;
  if (d !== 0) {
    if (max === rn) {
      h = (gn - bn) / d + (gn < bn ? 6 : 0);
    } else if (max === gn) {
      h = (bn - rn) / d + 2;
    } else {
      h = (rn - gn) / d + 4;
    }
    h *= 60;
  }

  return { h: Math.round(h), s: Math.round(s * 100), v: Math.round(v * 100) };
}

/** Standard HSL->RGB conversion, used to render swatches for detected `hsl()`/`hsla()` matches. */
export function hslToRgb({ h, s, l, a }: HslColor): RgbColor {
  const sN = s / 100;
  const lN = l / 100;
  const c = (1 - Math.abs(2 * lN - 1)) * sN;
  const hPrime = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hPrime % 2) - 1));
  const m = lN - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hPrime < 1) {
    r1 = c;
    g1 = x;
  } else if (hPrime < 2) {
    r1 = x;
    g1 = c;
  } else if (hPrime < 3) {
    g1 = c;
    b1 = x;
  } else if (hPrime < 4) {
    g1 = x;
    b1 = c;
  } else if (hPrime < 5) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
    a,
  };
}

function parseComponent(token: string, max: number): number {
  const trimmed = token.trim();
  if (trimmed.endsWith('%')) {
    return clamp((parseFloat(trimmed) / 100) * max, 0, max);
  }
  return clamp(parseFloat(trimmed), 0, max);
}

function parseAlphaToken(token: string | undefined): number {
  if (token === undefined) return 1;
  const trimmed = token.trim();
  if (!trimmed) return 1;
  if (trimmed.endsWith('%')) return clamp(parseFloat(trimmed) / 100, 0, 1);
  return clamp(parseFloat(trimmed), 0, 1);
}

/** Parses CSS `rgb()`/`rgba()` function syntax (comma or space separated, percentages allowed). */
export function parseRgbFunction(input: string): RgbColor | null {
  const match = /^rgba?\(\s*([^)]+)\s*\)$/i.exec(input.trim());
  if (!match) return null;
  const body = match[1] ?? '';
  const parts = body.split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return null;

  const r = parseComponent(parts[0] ?? '0', 255);
  const g = parseComponent(parts[1] ?? '0', 255);
  const b = parseComponent(parts[2] ?? '0', 255);
  const a = parseAlphaToken(parts[3]);
  if ([r, g, b, a].some((n) => Number.isNaN(n))) return null;

  return { r: Math.round(r), g: Math.round(g), b: Math.round(b), a };
}

/** Parses CSS `hsl()`/`hsla()` function syntax, including an optional trailing `deg` unit on hue. */
export function parseHslFunction(input: string): HslColor | null {
  const match = /^hsla?\(\s*([^)]+)\s*\)$/i.exec(input.trim());
  if (!match) return null;
  const body = match[1] ?? '';
  const parts = body.split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return null;

  const hToken = (parts[0] ?? '0').replace(/deg$/i, '');
  const h = ((parseFloat(hToken) % 360) + 360) % 360;
  const s = clamp(parseFloat(parts[1] ?? '0'), 0, 100);
  const l = clamp(parseFloat(parts[2] ?? '0'), 0, 100);
  const a = parseAlphaToken(parts[3]);
  if ([h, s, l, a].some((n) => Number.isNaN(n))) return null;

  return { h, s, l, a };
}

/** Parses any of hex / `rgb()` / `hsl()` syntax down to a common RgbColor for the popup. */
export function parseAnyColor(value: string): RgbColor | null {
  const trimmed = value.trim();
  if (trimmed.startsWith('#')) return hexToRgb(trimmed);
  if (/^rgba?\(/i.test(trimmed)) return parseRgbFunction(trimmed);
  if (/^hsla?\(/i.test(trimmed)) {
    const hsl = parseHslFunction(trimmed);
    return hsl ? hslToRgb(hsl) : null;
  }
  return null;
}
