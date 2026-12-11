/**
 * A curated slice of Tailwind CSS v3's default color palette — shades 50/100/300/500/700/900 for
 * each of the 20 non-grayscale-duplicate families. Values are Tailwind's public, stable default
 * theme constants (unchanged since v3's release), used only to find the closest named color to
 * an arbitrary RGB triple.
 */
type ShadeMap = Record<'50' | '100' | '300' | '500' | '700' | '900', string>;

const PALETTE: Record<string, ShadeMap> = {
  slate: {
    '50': '#f8fafc',
    '100': '#f1f5f9',
    '300': '#cbd5e1',
    '500': '#64748b',
    '700': '#334155',
    '900': '#0f172a',
  },
  gray: {
    '50': '#f9fafb',
    '100': '#f3f4f6',
    '300': '#d1d5db',
    '500': '#6b7280',
    '700': '#374151',
    '900': '#111827',
  },
  zinc: {
    '50': '#fafafa',
    '100': '#f4f4f5',
    '300': '#d4d4d8',
    '500': '#71717a',
    '700': '#3f3f46',
    '900': '#18181b',
  },
  red: {
    '50': '#fef2f2',
    '100': '#fee2e2',
    '300': '#fca5a5',
    '500': '#ef4444',
    '700': '#b91c1c',
    '900': '#7f1d1d',
  },
  orange: {
    '50': '#fff7ed',
    '100': '#ffedd5',
    '300': '#fdba74',
    '500': '#f97316',
    '700': '#c2410c',
    '900': '#7c2d12',
  },
  amber: {
    '50': '#fffbeb',
    '100': '#fef3c7',
    '300': '#fcd34d',
    '500': '#f59e0b',
    '700': '#b45309',
    '900': '#78350f',
  },
  yellow: {
    '50': '#fefce8',
    '100': '#fef9c3',
    '300': '#fde047',
    '500': '#eab308',
    '700': '#a16207',
    '900': '#713f12',
  },
  lime: {
    '50': '#f7fee7',
    '100': '#ecfccb',
    '300': '#bef264',
    '500': '#84cc16',
    '700': '#4d7c0f',
    '900': '#365314',
  },
  green: {
    '50': '#f0fdf4',
    '100': '#dcfce7',
    '300': '#86efac',
    '500': '#22c55e',
    '700': '#15803d',
    '900': '#14532d',
  },
  emerald: {
    '50': '#ecfdf5',
    '100': '#d1fae5',
    '300': '#6ee7b7',
    '500': '#10b981',
    '700': '#047857',
    '900': '#064e3b',
  },
  teal: {
    '50': '#f0fdfa',
    '100': '#ccfbf1',
    '300': '#5eead4',
    '500': '#14b8a6',
    '700': '#0f766e',
    '900': '#134e4a',
  },
  cyan: {
    '50': '#ecfeff',
    '100': '#cffafe',
    '300': '#67e8f9',
    '500': '#06b6d4',
    '700': '#0e7490',
    '900': '#164e63',
  },
  sky: {
    '50': '#f0f9ff',
    '100': '#e0f2fe',
    '300': '#7dd3fc',
    '500': '#0ea5e9',
    '700': '#0369a1',
    '900': '#0c4a6e',
  },
  blue: {
    '50': '#eff6ff',
    '100': '#dbeafe',
    '300': '#93c5fd',
    '500': '#3b82f6',
    '700': '#1d4ed8',
    '900': '#1e3a8a',
  },
  indigo: {
    '50': '#eef2ff',
    '100': '#e0e7ff',
    '300': '#a5b4fc',
    '500': '#6366f1',
    '700': '#4338ca',
    '900': '#312e81',
  },
  violet: {
    '50': '#f5f3ff',
    '100': '#ede9fe',
    '300': '#c4b5fd',
    '500': '#8b5cf6',
    '700': '#6d28d9',
    '900': '#4c1d95',
  },
  purple: {
    '50': '#faf5ff',
    '100': '#f3e8ff',
    '300': '#d8b4fe',
    '500': '#a855f7',
    '700': '#7e22ce',
    '900': '#581c87',
  },
  fuchsia: {
    '50': '#fdf4ff',
    '100': '#fae8ff',
    '300': '#f0abfc',
    '500': '#d946ef',
    '700': '#a21caf',
    '900': '#701a75',
  },
  pink: {
    '50': '#fdf2f8',
    '100': '#fce7f3',
    '300': '#f9a8d4',
    '500': '#ec4899',
    '700': '#be185d',
    '900': '#831843',
  },
  rose: {
    '50': '#fff1f2',
    '100': '#ffe4e6',
    '300': '#fda4af',
    '500': '#f43f5e',
    '700': '#be123c',
    '900': '#881337',
  },
};

export interface TailwindColorEntry {
  name: string;
  hex: string;
}

export const TAILWIND_COLORS: readonly TailwindColorEntry[] = Object.entries(PALETTE).flatMap(
  ([family, shades]) =>
    Object.entries(shades).map(([shade, hex]) => ({ name: `${family}-${shade}`, hex })),
);

function hexToRgbTuple(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export interface NearestTailwindColor {
  name: string;
  hex: string;
  distance: number;
}

/** Finds the closest Tailwind swatch to an RGB triple via Euclidean distance in RGB space. */
export function findNearestTailwindColor(r: number, g: number, b: number): NearestTailwindColor {
  let best: NearestTailwindColor | null = null;

  for (const entry of TAILWIND_COLORS) {
    const [tr, tg, tb] = hexToRgbTuple(entry.hex);
    const distance = Math.sqrt((r - tr) ** 2 + (g - tg) ** 2 + (b - tb) ** 2);
    if (!best || distance < best.distance) {
      best = { name: entry.name, hex: entry.hex, distance };
    }
  }

  return best ?? { name: 'gray-500', hex: '#6b7280', distance: Infinity };
}
