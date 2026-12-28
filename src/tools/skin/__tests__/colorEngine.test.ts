import { describe, expect, it } from 'vitest';
import {
  clusterSkinColors,
  createDefaultGroupEdit,
  renderRecoloredSkin,
} from '../colorEngine';
import { oklchToSrgbGamutSafe, srgbToOklch } from '../oklch';
import {
  decodeProtectMask,
  encodeProtectMask,
  sanitizePersistedSkinState,
} from '../storage';
import { getPixelRegion } from '../uvMap';

function makeCanvas64(): Uint8ClampedArray {
  return new Uint8ClampedArray(64 * 64 * 4);
}

function fillRect(
  data: Uint8ClampedArray,
  x0: number,
  y0: number,
  w: number,
  h: number,
  rgb: [number, number, number],
) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const off = (y * 64 + x) * 4;
      data[off] = rgb[0];
      data[off + 1] = rgb[1];
      data[off + 2] = rgb[2];
      data[off + 3] = 255;
    }
  }
}

function getPixelOklch(data: Uint8ClampedArray, x: number, y: number) {
  const off = (y * 64 + x) * 4;
  return srgbToOklch(data[off], data[off + 1], data[off + 2]);
}

describe('Skin OKLCH Color Engine', () => {
  it('round-trips sRGB -> OKLCH -> sRGB accurately within +-1 channel', () => {
    const samples: [number, number, number][] = [
      [37, 99, 235], // blue
      [234, 179, 8], // yellow
      [234, 88, 12], // orange
      [22, 163, 74], // green
      [245, 245, 245], // white
      [24, 24, 28], // black
    ];
    for (const [r, g, b] of samples) {
      const oklch = srgbToOklch(r, g, b);
      const [rr, gg, bb] = oklchToSrgbGamutSafe(oklch.L, oklch.C, oklch.H);
      expect(Math.abs(rr - r)).toBeLessThanOrEqual(1);
      expect(Math.abs(gg - g)).toBeLessThanOrEqual(1);
      expect(Math.abs(bb - b)).toBeLessThanOrEqual(1);
    }
  });

  it('clusters shaded Blue Bear into 1 blue group and recolors to Green preserving shading depth', () => {
    const skin = makeCanvas64();
    // Shaded blue fur across head & torso: dark shadow, midtone, bright highlight
    fillRect(skin, 8, 8, 8, 3, [22, 56, 138]); // shadow blue
    fillRect(skin, 8, 11, 8, 3, [48, 112, 224]); // mid blue
    fillRect(skin, 8, 14, 8, 2, [120, 178, 252]); // highlight blue
    // Torso also blue
    fillRect(skin, 20, 20, 8, 12, [48, 112, 224]);

    const { clusters, pixelClusterMap } = clusterSkinColors(skin, 64, 64, 5);
    expect(clusters.length).toBe(1);
    expect(clusters[0].name).toContain('Blue');

    const edit = {
      ...createDefaultGroupEdit(clusters[0]),
      targetHex: '#16a34a', // Green!
    };
    const out = renderRecoloredSkin(
      skin,
      64,
      64,
      pixelClusterMap,
      clusters,
      { [clusters[0].id]: edit },
      new Uint8Array(64 * 64),
    );

    const shadow = getPixelOklch(out, 10, 9);
    const mid = getPixelOklch(out, 10, 12);
    const hi = getPixelOklch(out, 10, 15);

    // Must now be green hue (~135..165 deg in OKLCH)
    expect(mid.H).toBeGreaterThan(130);
    expect(mid.H).toBeLessThan(170);
    // Strict shading depth preserved: highlight > mid > shadow
    expect(hi.L).toBeGreaterThan(mid.L + 0.05);
    expect(mid.L).toBeGreaterThan(shadow.L + 0.05);
  });

  it('recolors shaded Yellow & Orange Duck into White & Black without flattening depth', () => {
    const skin = makeCanvas64();
    // Shaded yellow duck body (3 lightness levels)
    fillRect(skin, 20, 20, 8, 4, [180, 145, 16]); // yellow shadow
    fillRect(skin, 20, 24, 8, 4, [238, 200, 32]); // yellow mid
    fillRect(skin, 20, 28, 8, 4, [254, 238, 118]); // yellow highlight

    // Shaded orange duck beak on head (3 lightness levels)
    fillRect(skin, 8, 10, 4, 2, [160, 62, 10]); // orange shadow
    fillRect(skin, 8, 12, 4, 2, [232, 102, 16]); // orange mid
    fillRect(skin, 8, 14, 4, 2, [252, 152, 68]); // orange highlight

    const { clusters, pixelClusterMap } = clusterSkinColors(skin, 64, 64, 5);
    const yellowCluster = clusters.find((c) => c.name === 'Yellow');
    const orangeCluster = clusters.find((c) => c.name === 'Orange');
    expect(yellowCluster).toBeDefined();
    expect(orangeCluster).toBeDefined();

    const edits = {
      [yellowCluster!.id]: {
        ...createDefaultGroupEdit(yellowCluster!),
        targetHex: '#f4f4f4', // White
      },
      [orangeCluster!.id]: {
        ...createDefaultGroupEdit(orangeCluster!),
        targetHex: '#1e1e1e', // Black
      },
    };

    const out = renderRecoloredSkin(
      skin,
      64,
      64,
      pixelClusterMap,
      clusters,
      edits,
      new Uint8Array(64 * 64),
    );

    // Yellow -> White: near zero chroma AND strict shading preserved (no flat 255 clipping)
    const yShadow = getPixelOklch(out, 22, 21);
    const yMid = getPixelOklch(out, 22, 25);
    const yHi = getPixelOklch(out, 22, 29);
    expect(yMid.C).toBeLessThan(0.01);
    expect(yHi.L).toBeGreaterThan(yMid.L + 0.02);
    expect(yMid.L).toBeGreaterThan(yShadow.L + 0.05);

    // Orange -> Black: dark charcoal/black AND strict shading preserved (no crushed flat 0)
    const oShadow = getPixelOklch(out, 9, 10);
    const oMid = getPixelOklch(out, 9, 12);
    const oHi = getPixelOklch(out, 9, 14);
    expect(oMid.C).toBeLessThan(0.01);
    expect(oMid.L).toBeLessThan(0.32);
    expect(oHi.L).toBeGreaterThan(oMid.L + 0.03);
    expect(oMid.L).toBeGreaterThan(oShadow.L + 0.03);
  });

  it('respects body-part toggles and pixel protectMask', () => {
    const skin = makeCanvas64();
    fillRect(skin, 8, 8, 4, 4, [48, 112, 224]); // Head base blue
    fillRect(skin, 20, 20, 4, 4, [48, 112, 224]); // Torso base blue

    const { clusters, pixelClusterMap } = clusterSkinColors(skin, 64, 64, 5);
    const blue = clusters[0];

    // Disable Head in partMask, and protect torso pixel (20, 20)
    const protectMask = new Uint8Array(64 * 64);
    protectMask[20 * 64 + 20] = 1;

    const edit = {
      ...createDefaultGroupEdit(blue),
      targetHex: '#dc2626', // Red
      partMask: { head: false, torso: true, arms: true, legs: true, outerLayer: true },
    };

    const out = renderRecoloredSkin(
      skin,
      64,
      64,
      pixelClusterMap,
      clusters,
      { [blue.id]: edit },
      protectMask,
    );

    // Head pixel (8,8) untouched (still blue)
    expect(out[(8 * 64 + 8) * 4]).toBe(48);
    expect(out[(8 * 64 + 8) * 4 + 2]).toBe(224);

    // Protected torso pixel (20,20) untouched (still blue)
    expect(out[(20 * 64 + 20) * 4]).toBe(48);
    expect(out[(20 * 64 + 20) * 4 + 2]).toBe(224);

    // Unprotected torso pixel (21,21) recolored to red
    expect(out[(21 * 64 + 21) * 4]).toBeGreaterThan(150);
    expect(out[(21 * 64 + 21) * 4 + 2]).toBeLessThan(80);
  });

  it('maps 64x64 UV coordinates to exact body parts and layers', () => {
    expect(getPixelRegion(8, 8, 64)).toEqual({ part: 'head', layer: 'base' });
    expect(getPixelRegion(40, 8, 64)).toEqual({ part: 'head', layer: 'outer' });
    expect(getPixelRegion(24, 24, 64)).toEqual({ part: 'torso', layer: 'base' });
    expect(getPixelRegion(24, 40, 64)).toEqual({ part: 'torso', layer: 'outer' });
    expect(getPixelRegion(44, 24, 64)).toEqual({ part: 'arms', layer: 'base' });
    expect(getPixelRegion(52, 54, 64)).toEqual({ part: 'arms', layer: 'outer' });
    expect(getPixelRegion(4, 24, 64)).toEqual({ part: 'legs', layer: 'base' });
    expect(getPixelRegion(4, 54, 64)).toEqual({ part: 'legs', layer: 'outer' });
  });

  it('encodes/decodes protect mask and sanitizes persisted skin state cleanly', () => {
    const mask = new Uint8Array(64 * 64);
    mask[10] = 1;
    mask[512] = 1;
    const encoded = encodeProtectMask(mask);
    expect(encoded).toEqual([10, 512]);

    const decoded = decodeProtectMask([...encoded, -1, 99999, 'bad'], 64 * 64);
    expect(decoded[10]).toBe(1);
    expect(decoded[512]).toBe(1);
    expect(decoded[0]).toBe(0);

    expect(sanitizePersistedSkinState({ skinDataUrl: 'http://bad' })).toBeNull();

    const valid = sanitizePersistedSkinState({
      version: 1,
      skinDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      fileName: 'duck.png',
      sensitivity: 7,
      edits: {
        0: {
          enabled: true,
          targetHex: '#f4f4f4',
          hueShift: 15,
          saturation: 1.2,
          brightness: 0.1,
          partMask: { head: false, torso: true, arms: true, legs: true, outerLayer: true },
        },
        1: { targetHex: 'not-a-hex' },
      },
      protectedIndices: [10, 512],
      viewMode: '3d',
      modelType: 'slim',
      showOuterLayer: false,
    });

    expect(valid).not.toBeNull();
    expect(valid!.fileName).toBe('duck.png');
    expect(valid!.sensitivity).toBe(7);
    expect(valid!.edits[0].targetHex).toBe('#f4f4f4');
    expect(valid!.edits[0].partMask.head).toBe(false);
    expect(valid!.edits[1]).toBeUndefined();
    expect(valid!.viewMode).toBe('3d');
    expect(valid!.modelType).toBe('slim');
    expect(valid!.showOuterLayer).toBe(false);
  });
});
