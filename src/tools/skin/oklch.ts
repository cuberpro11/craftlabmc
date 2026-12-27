import type { OklchColor } from './types';

function srgbChannelToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgbChannel(v: number): number {
  const clamped = Math.min(1, Math.max(0, v));
  const s = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(Math.min(255, Math.max(0, s * 255)));
}

export function wrap360(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function wrap180(deg: number): number {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  if (d === -180) d = 180;
  return d;
}

export function circularHueDiff(h1: number, h2: number): number {
  return Math.abs(wrap180(h1 - h2));
}

export function srgbToOklch(r: number, g: number, b: number): OklchColor {
  const lr = srgbChannelToLinear(r);
  const lg = srgbChannelToLinear(g);
  const lb = srgbChannelToLinear(b);

  const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
  const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
  const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  const L = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_;
  const bVal = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_;

  const C = Math.hypot(a, bVal);
  const H = C < 1e-6 ? 0 : wrap360((Math.atan2(bVal, a) * 180) / Math.PI);

  return { L, C, H };
}

function oklchToLinearSrgb(L: number, C: number, H: number): [number, number, number] {
  const rad = (H * Math.PI) / 180;
  const a = C * Math.cos(rad);
  const b = C * Math.sin(rad);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

  return [lr, lg, lb];
}

function inLinearGamut(lr: number, lg: number, lb: number): boolean {
  const eps = 1e-4;
  return (
    lr >= -eps &&
    lr <= 1 + eps &&
    lg >= -eps &&
    lg <= 1 + eps &&
    lb >= -eps &&
    lb <= 1 + eps
  );
}

/**
 * Converts OKLCH to sRGB while binary-searching maximum in-gamut chroma at fixed (L, H).
 * Preserves exact perceptual lightness and hue without clipping artifacts.
 */
export function oklchToSrgbGamutSafe(L: number, C: number, H: number): [number, number, number] {
  const clampedL = Math.min(1, Math.max(0, L));
  const clampedC = Math.max(0, C);

  if (clampedL <= 0.001) return [0, 0, 0];
  if (clampedL >= 0.999) return [255, 255, 255];

  const [lr0, lg0, lb0] = oklchToLinearSrgb(clampedL, clampedC, H);
  if (inLinearGamut(lr0, lg0, lb0)) {
    return [linearToSrgbChannel(lr0), linearToSrgbChannel(lg0), linearToSrgbChannel(lb0)];
  }

  let lo = 0;
  let hi = clampedC;
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) * 0.5;
    const [lr, lg, lb] = oklchToLinearSrgb(clampedL, mid, H);
    if (inLinearGamut(lr, lg, lb)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const [lr, lg, lb] = oklchToLinearSrgb(clampedL, lo, H);
  return [linearToSrgbChannel(lr), linearToSrgbChannel(lg), linearToSrgbChannel(lb)];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.min(255, Math.max(0, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

export function hexToOklch(hex: string): OklchColor {
  const [r, g, b] = hexToRgb(hex);
  return srgbToOklch(r, g, b);
}

export function oklchToHex(L: number, C: number, H: number): string {
  const [r, g, b] = oklchToSrgbGamutSafe(L, C, H);
  return rgbToHex(r, g, b);
}

/**
 * Generates a friendly human-readable color name from OKLCH values.
 */
export function autoColorName(L: number, C: number, H: number): string {
  if (C < 0.032) {
    if (L < 0.26) return 'Black';
    if (L < 0.46) return 'Dark Gray';
    if (L < 0.72) return 'Gray';
    if (L < 0.87) return 'Light Gray';
    return 'White';
  }

  const hue = wrap360(H);
  if (L < 0.56 && hue >= 30 && hue <= 88 && C < 0.145) {
    return L < 0.36 ? 'Dark Brown' : 'Brown';
  }
  if (L > 0.75 && hue >= 45 && hue <= 82 && C < 0.11) {
    return 'Tan / Peach';
  }

  if (hue < 16 || hue >= 348) return L > 0.72 ? 'Pink' : 'Red';
  if (hue < 42) return L < 0.45 ? 'Dark Red' : 'Red';
  if (hue < 76) return 'Orange';
  if (hue < 114) return 'Yellow';
  if (hue < 136) return 'Lime';
  if (hue < 168) return 'Green';
  if (hue < 200) return 'Teal';
  if (hue < 230) return 'Cyan';
  if (hue < 270) return L < 0.42 ? 'Navy Blue' : 'Blue';
  if (hue < 294) return 'Indigo';
  if (hue < 324) return 'Purple';
  return 'Pink';
}
