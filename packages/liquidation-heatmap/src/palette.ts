import type { LiquidationHeatmapPalette } from './config';

const PALETTES: Record<LiquidationHeatmapPalette, readonly string[]> = {
  // Deep indigo -> royal blue -> teal -> emerald -> bright yellow.
  viridis: ['#1b1448', '#2c4f8f', '#1f9e89', '#6ece58', '#fde725'],
  // Deep plum -> crimson -> orange -> bright cream.
  magma: ['#180f3d', '#721f81', '#cd4071', '#f78212', '#fcfdbf'],
  // Deep navy -> cyan -> amber -> bright white-yellow.
  thermal: ['#0b1d45', '#156082', '#2cb5a0', '#f4b942', '#fff48f'],
};

type Rgb = readonly [number, number, number];

function parseHexRgb(hex: string): Rgb {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean.length === 8
        ? clean.slice(2)
        : clean;
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n)) return [253, 231, 37];
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

function toHexByte(v: number): string {
  return Math.max(0, Math.min(255, Math.round(v)))
    .toString(16)
    .padStart(2, '0');
}

export function resolvePaletteStops(
  palette: LiquidationHeatmapPalette | readonly string[] | undefined,
): readonly Rgb[] {
  const hexes =
    typeof palette === 'string'
      ? (PALETTES[palette] ?? PALETTES.viridis)
      : Array.isArray(palette) && palette.length > 0
        ? palette
        : PALETTES.viridis;
  return hexes.map(parseHexRgb);
}

/**
 * Sample a `#rrggbb` color at normalized `t` in `[0, 1]` along `stops`.
 */
export function samplePaletteColor(stops: readonly Rgb[], t: number): string {
  if (stops.length === 0) return '#fde725';
  if (stops.length === 1) {
    const [r, g, b] = stops[0];
    return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
  }
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const [r0, g0, b0] = stops[idx];
  const [r1, g1, b1] = stops[idx + 1];
  return `#${toHexByte(r0 + (r1 - r0) * frac)}${toHexByte(g0 + (g1 - g0) * frac)}${toHexByte(b0 + (b1 - b0) * frac)}`;
}
