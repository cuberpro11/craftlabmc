export type BodyPart = 'head' | 'torso' | 'arms' | 'legs';
export type SkinLayer = 'base' | 'outer';

export interface PixelRegion {
  part: BodyPart;
  layer: SkinLayer;
}

export interface PartMask {
  head: boolean;
  torso: boolean;
  arms: boolean;
  legs: boolean;
  outerLayer: boolean;
}

export interface OklchColor {
  L: number; // 0..1
  C: number; // 0..~0.4
  H: number; // 0..360
}

export interface ColorCluster {
  id: number;
  name: string;
  pixelCount: number;
  isNeutral: boolean;
  meanL: number;
  meanC: number;
  meanH: number;
  minL: number;
  maxL: number;
  representativeHex: string;
  /** Sample shade swatches from shadow -> mid -> highlight for visual preview */
  shadeHexes: [string, string, string];
}

export interface GroupEdit {
  enabled: boolean;
  targetHex: string;
  hueShift: number; // -180..180 degrees
  saturation: number; // 0..2 multiplier (1 = 100%)
  brightness: number; // -0.45..0.45 OKLCH lightness offset
  partMask: PartMask;
}

export type SkinModelType = 'auto-detect' | 'default' | 'slim';
export type ViewMode = 'split' | '3d' | '2d';
export type Canvas2DTool = 'pick' | 'protect' | 'unprotect';

export interface SkinEditorSnapshot {
  sensitivity: number;
  edits: Record<number, GroupEdit>;
  protectMask: Uint8Array;
}

export const DEFAULT_PART_MASK: PartMask = {
  head: true,
  torso: true,
  arms: true,
  legs: true,
  outerLayer: true,
};
