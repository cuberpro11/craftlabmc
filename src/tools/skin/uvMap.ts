import type { BodyPart, PartMask, PixelRegion } from './types';

interface UvRect {
  x: number;
  y: number;
  w: number;
  h: number;
  part: BodyPart;
  layer: 'base' | 'outer';
  label: string;
}

/**
 * Exact Minecraft 64x64 and 64x32 skin UV layout regions.
 */
export const SKIN_UV_RECTS_64: UvRect[] = [
  // Row 0..15: Head base + Head outer (hat)
  { x: 0, y: 0, w: 32, h: 16, part: 'head', layer: 'base', label: 'Head' },
  { x: 32, y: 0, w: 32, h: 16, part: 'head', layer: 'outer', label: 'Hat' },

  // Row 16..31: Right Leg base, Torso base, Right Arm base
  { x: 0, y: 16, w: 16, h: 16, part: 'legs', layer: 'base', label: 'R Leg' },
  { x: 16, y: 16, w: 24, h: 16, part: 'torso', layer: 'base', label: 'Torso' },
  { x: 40, y: 16, w: 16, h: 16, part: 'arms', layer: 'base', label: 'R Arm' },

  // Row 32..47: Right Leg outer, Torso outer, Right Arm outer
  { x: 0, y: 32, w: 16, h: 16, part: 'legs', layer: 'outer', label: 'R Leg 2' },
  { x: 16, y: 32, w: 24, h: 16, part: 'torso', layer: 'outer', label: 'Jacket' },
  { x: 40, y: 32, w: 16, h: 16, part: 'arms', layer: 'outer', label: 'R Sleeve' },

  // Row 48..63: Left Leg outer, Left Leg base, Left Arm base, Left Arm outer
  { x: 0, y: 48, w: 16, h: 16, part: 'legs', layer: 'outer', label: 'L Leg 2' },
  { x: 16, y: 48, w: 16, h: 16, part: 'legs', layer: 'base', label: 'L Leg' },
  { x: 32, y: 48, w: 16, h: 16, part: 'arms', layer: 'base', label: 'L Arm' },
  { x: 48, y: 48, w: 16, h: 16, part: 'arms', layer: 'outer', label: 'L Sleeve' },
];

export function getPixelRegion(x: number, y: number, height: number): PixelRegion {
  if (y < 16) {
    return x < 32 ? { part: 'head', layer: 'base' } : { part: 'head', layer: 'outer' };
  }
  if (y < 32) {
    if (x < 16) return { part: 'legs', layer: 'base' };
    if (x < 40) return { part: 'torso', layer: 'base' };
    return { part: 'arms', layer: 'base' };
  }
  if (height <= 32) {
    return { part: 'torso', layer: 'base' };
  }
  if (y < 48) {
    if (x < 16) return { part: 'legs', layer: 'outer' };
    if (x < 40) return { part: 'torso', layer: 'outer' };
    return { part: 'arms', layer: 'outer' };
  }
  // y: 48..63
  if (x < 16) return { part: 'legs', layer: 'outer' };
  if (x < 32) return { part: 'legs', layer: 'base' };
  if (x < 48) return { part: 'arms', layer: 'base' };
  return { part: 'arms', layer: 'outer' };
}

export function regionMatchesPartMask(region: PixelRegion, mask: PartMask): boolean {
  if (region.layer === 'outer' && !mask.outerLayer) return false;
  return mask[region.part];
}
