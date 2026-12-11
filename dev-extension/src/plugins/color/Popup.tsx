import { useMemo, useState } from 'react';
import type { PluginPopupProps } from '@core/types';
import { Field } from '@components/ui/Field';
import type { RgbColor } from './convert';
import { hexToRgb, parseAnyColor, rgbToHex, rgbToHsl, rgbToHsv } from './convert';
import { findNearestTailwindColor } from './tailwindColors';

function formatRgb(rgb: RgbColor): string {
  const alpha = Number(rgb.a.toFixed(2));
  return rgb.a < 1
    ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`
    : `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
}

function formatHsl(rgb: RgbColor): string {
  const { h, s, l } = rgbToHsl(rgb);
  const alpha = Number(rgb.a.toFixed(2));
  return rgb.a < 1 ? `hsla(${h}, ${s}%, ${l}%, ${alpha})` : `hsl(${h}, ${s}%, ${l}%)`;
}

function formatHsv(rgb: RgbColor): string {
  const { h, s, v } = rgbToHsv(rgb);
  return `hsv(${h}, ${s}%, ${v}%)`;
}

function ColorDetails({ rgb }: { rgb: RgbColor }): JSX.Element {
  const hex = rgbToHex(rgb, rgb.a < 1);
  const rgbStr = formatRgb(rgb);
  const hslStr = formatHsl(rgb);
  const hsvStr = formatHsv(rgb);
  const nearest = findNearestTailwindColor(rgb.r, rgb.g, rgb.b);

  return (
    <div className="flex flex-col gap-3">
      <div
        className="h-12 w-full rounded-md border border-devlens-border"
        style={{ backgroundColor: rgbStr }}
      />
      <div className="flex flex-col divide-y divide-devlens-border">
        <Field label="HEX" value={hex} />
        <Field label="RGB" value={rgbStr} />
        <Field label="HSL" value={hslStr} />
        <Field label="HSV" value={hsvStr} />
        <Field label="Nearest Tailwind" value={nearest.name}>
          <span className="flex items-center gap-1.5">
            <span
              className="h-3 w-3 shrink-0 rounded-full border border-devlens-border"
              style={{ backgroundColor: nearest.hex }}
            />
            <span className="font-mono text-xs text-devlens-text">{nearest.name}</span>
          </span>
        </Field>
      </div>
    </div>
  );
}

export function ColorPopup({ match, seedValue }: PluginPopupProps): JSX.Element {
  const seed = match?.value ?? seedValue ?? '';
  const seedRgb = useMemo(() => (seed ? parseAnyColor(seed) : null), [seed]);
  const [pickerHex, setPickerHex] = useState('#3b82f6');

  if (!seed) {
    const pickedRgb = hexToRgb(pickerHex);
    return (
      <div className="flex flex-col gap-3">
        <input
          type="color"
          value={pickerHex}
          onChange={(e) => setPickerHex(e.target.value)}
          className="h-9 w-full cursor-pointer rounded-md border border-devlens-border bg-transparent"
        />
        {pickedRgb && <ColorDetails rgb={pickedRgb} />}
      </div>
    );
  }

  if (!seedRgb) {
    return (
      <div className="rounded-md border border-devlens-danger/40 bg-devlens-danger/10 px-2 py-1.5 text-xs text-devlens-danger">
        Could not parse &quot;{seed}&quot; as a color.
      </div>
    );
  }

  return <ColorDetails rgb={seedRgb} />;
}
