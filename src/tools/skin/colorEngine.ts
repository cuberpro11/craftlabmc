import {
  autoColorName,
  circularHueDiff,
  hexToOklch,
  oklchToHex,
  oklchToSrgbGamutSafe,
  srgbToOklch,
  wrap180,
  wrap360,
} from './oklch';
import {
  DEFAULT_PART_MASK,
  type ColorCluster,
  type GroupEdit,
  type OklchColor,
} from './types';
import { getPixelRegion, regionMatchesPartMask } from './uvMap';

const NEUTRAL_CHROMA_THRESHOLD = 0.032;

interface UniqueColor {
  key: number;
  r: number;
  g: number;
  b: number;
  L: number;
  C: number;
  H: number;
  isNeutral: boolean;
  count: number;
}

interface InternalCluster {
  isNeutral: boolean;
  sumL: number;
  sumC: number;
  sumSinH: number;
  sumCosH: number;
  totalWeight: number;
  minL: number;
  maxL: number;
  colors: UniqueColor[];
}

export interface ClusterResult {
  clusters: ColorCluster[];
  /** Length width*height; -1 for transparent pixels, else cluster.id */
  pixelClusterMap: Int16Array;
}

function getClusterMean(c: InternalCluster): { meanL: number; meanC: number; meanH: number } {
  const w = Math.max(1, c.totalWeight);
  const meanL = c.sumL / w;
  const meanC = c.sumC / w;
  const meanH = c.isNeutral ? 0 : wrap360((Math.atan2(c.sumSinH, c.sumCosH) * 180) / Math.PI);
  return { meanL, meanC, meanH };
}

function addColorToCluster(cluster: InternalCluster, u: UniqueColor): void {
  const w = u.count;
  cluster.sumL += u.L * w;
  cluster.sumC += u.C * w;
  if (!cluster.isNeutral) {
    const rad = (u.H * Math.PI) / 180;
    const chromaWeight = w * Math.max(0.02, u.C);
    cluster.sumSinH += Math.sin(rad) * chromaWeight;
    cluster.sumCosH += Math.cos(rad) * chromaWeight;
  }
  cluster.totalWeight += w;
  cluster.minL = Math.min(cluster.minL, u.L);
  cluster.maxL = Math.max(cluster.maxL, u.L);
  cluster.colors.push(u);
}

function rebuildClusterStats(cluster: InternalCluster): void {
  cluster.sumL = 0;
  cluster.sumC = 0;
  cluster.sumSinH = 0;
  cluster.sumCosH = 0;
  cluster.totalWeight = 0;
  cluster.minL = 1;
  cluster.maxL = 0;
  for (const u of cluster.colors) {
    const w = u.count;
    cluster.sumL += u.L * w;
    cluster.sumC += u.C * w;
    if (!cluster.isNeutral) {
      const rad = (u.H * Math.PI) / 180;
      const chromaWeight = w * Math.max(0.02, u.C);
      cluster.sumSinH += Math.sin(rad) * chromaWeight;
      cluster.sumCosH += Math.cos(rad) * chromaWeight;
    }
    cluster.totalWeight += w;
    cluster.minL = Math.min(cluster.minL, u.L);
    cluster.maxL = Math.max(cluster.maxL, u.L);
  }
}

function colorDistanceToCluster(
  u: UniqueColor,
  cluster: InternalCluster,
  hueTol: number,
  lightTol: number,
): number {
  if (u.isNeutral !== cluster.isNeutral) return Infinity;
  const { meanL, meanC, meanH } = getClusterMean(cluster);

  if (u.isNeutral) {
    return Math.abs(u.L - meanL) / lightTol;
  }

  const dH = circularHueDiff(u.H, meanH) / hueTol;
  const dC = Math.abs(u.C - meanC) / 0.22;
  // Lightness has low weight so all shades of one color stay grouped,
  // except splitting dark browns from bright yellows on warm hues.
  const isWarm =
    (u.H >= 28 && u.H <= 95) && (meanH >= 28 && meanH <= 95);
  const lightWeight = isWarm ? 0.45 : 0.14;
  const dL = (Math.abs(u.L - meanL) / 0.45) * lightWeight;

  return Math.hypot(dH, dC * 0.35, dL);
}

/**
 * Clusters skin pixels into shade-invariant perceptual OKLCH color groups.
 * sensitivity: 1 (coarsest, merges wide hue families) -> 10 (finest, splits subtle tints).
 */
export function clusterSkinColors(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  sensitivity = 5,
): ClusterResult {
  const clampedSens = Math.min(10, Math.max(1, sensitivity));
  // Sensitivity 1 -> 46 deg, 5 -> 26 deg, 10 -> 11 deg
  const hueTol = 50 - clampedSens * 3.9;
  // Sensitivity 1 -> 0.38, 5 -> 0.22, 10 -> 0.10
  const lightTol = 0.41 - clampedSens * 0.031;

  const uniqueMap = new Map<number, UniqueColor>();
  const pixelCount = width * height;
  const pixelKeys = new Int32Array(pixelCount).fill(-1);

  for (let i = 0; i < pixelCount; i++) {
    const off = i * 4;
    const a = data[off + 3];
    if (a < 16) continue;

    const r = data[off];
    const g = data[off + 1];
    const b = data[off + 2];
    const key = (r << 16) | (g << 8) | b;
    pixelKeys[i] = key;

    const existing = uniqueMap.get(key);
    if (existing) {
      existing.count++;
    } else {
      const oklch = srgbToOklch(r, g, b);
      uniqueMap.set(key, {
        key,
        r,
        g,
        b,
        L: oklch.L,
        C: oklch.C,
        H: oklch.H,
        isNeutral: oklch.C < NEUTRAL_CHROMA_THRESHOLD,
        count: 1,
      });
    }
  }

  // Sort unique colors by pixel count descending so dominant shades seed clusters cleanly
  const uniqueColors = Array.from(uniqueMap.values()).sort((a, b) => b.count - a.count);

  const internalClusters: InternalCluster[] = [];

  for (const u of uniqueColors) {
    let bestIdx = -1;
    let bestDist = Infinity;

    for (let ci = 0; ci < internalClusters.length; ci++) {
      const dist = colorDistanceToCluster(u, internalClusters[ci], hueTol, lightTol);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = ci;
      }
    }

    if (bestIdx >= 0 && bestDist <= 1.0) {
      addColorToCluster(internalClusters[bestIdx], u);
    } else {
      const created: InternalCluster = {
        isNeutral: u.isNeutral,
        sumL: 0,
        sumC: 0,
        sumSinH: 0,
        sumCosH: 0,
        totalWeight: 0,
        minL: 1,
        maxL: 0,
        colors: [],
      };
      addColorToCluster(created, u);
      internalClusters.push(created);
    }
  }

  // Merge closely overlapping clusters after initial seeding
  let merged = true;
  while (merged && internalClusters.length > 1) {
    merged = false;
    outer: for (let i = 0; i < internalClusters.length; i++) {
      for (let j = i + 1; j < internalClusters.length; j++) {
        const a = internalClusters[i];
        const b = internalClusters[j];
        if (a.isNeutral !== b.isNeutral) continue;
        const ma = getClusterMean(a);
        const mb = getClusterMean(b);

        const canMerge = a.isNeutral
          ? Math.abs(ma.meanL - mb.meanL) <= lightTol * 0.78
          : circularHueDiff(ma.meanH, mb.meanH) <= hueTol * 0.78 &&
            Math.abs(ma.meanL - mb.meanL) <= 0.42;

        if (canMerge) {
          for (const u of b.colors) addColorToCluster(a, u);
          internalClusters.splice(j, 1);
          merged = true;
          break outer;
        }
      }
    }
  }

  // Two refinement reassignment passes for crisp cluster boundaries
  for (let iter = 0; iter < 2; iter++) {
    const nextBuckets: UniqueColor[][] = internalClusters.map(() => []);
    for (const u of uniqueColors) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let ci = 0; ci < internalClusters.length; ci++) {
        const d = colorDistanceToCluster(u, internalClusters[ci], hueTol, lightTol);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = ci;
        }
      }
      nextBuckets[bestIdx].push(u);
    }
    for (let ci = 0; ci < internalClusters.length; ci++) {
      internalClusters[ci].colors = nextBuckets[ci];
      rebuildClusterStats(internalClusters[ci]);
    }
  }

  // Drop empty clusters and sort by pixel count descending
  const activeClusters = internalClusters
    .filter((c) => c.totalWeight > 0)
    .sort((a, b) => b.totalWeight - a.totalWeight);

  // Build final ColorCluster metadata and key -> clusterId lookup
  const keyToClusterId = new Map<number, number>();
  const nameCounts = new Map<string, number>();

  const clusters: ColorCluster[] = activeClusters.map((c, idx) => {
    const { meanL, meanC, meanH } = getClusterMean(c);
    const baseName = autoColorName(meanL, meanC, meanH);
    const seen = (nameCounts.get(baseName) ?? 0) + 1;
    nameCounts.set(baseName, seen);
    const name = seen > 1 ? `${baseName} ${seen}` : baseName;

    for (const u of c.colors) {
      keyToClusterId.set(u.key, idx);
    }

    const repHex = oklchToHex(meanL, meanC, meanH);
    const shadeDark = oklchToHex(Math.max(0.08, c.minL), meanC, meanH);
    const shadeLight = oklchToHex(Math.min(0.97, c.maxL), meanC, meanH);

    return {
      id: idx,
      name,
      pixelCount: c.totalWeight,
      isNeutral: c.isNeutral,
      meanL,
      meanC,
      meanH,
      minL: c.minL,
      maxL: c.maxL,
      representativeHex: repHex,
      shadeHexes: [shadeDark, repHex, shadeLight],
    };
  });

  const pixelClusterMap = new Int16Array(pixelCount).fill(-1);
  for (let i = 0; i < pixelCount; i++) {
    const key = pixelKeys[i];
    if (key !== -1) {
      pixelClusterMap[i] = keyToClusterId.get(key) ?? -1;
    }
  }

  return { clusters, pixelClusterMap };
}

export function createDefaultGroupEdit(cluster: ColorCluster): GroupEdit {
  return {
    enabled: true,
    targetHex: cluster.representativeHex,
    hueShift: 0,
    saturation: 1,
    brightness: 0,
    partMask: { ...DEFAULT_PART_MASK },
  };
}

export function isGroupEdited(cluster: ColorCluster, edit: GroupEdit | undefined): boolean {
  if (!edit || !edit.enabled) return false;
  return (
    edit.targetHex.toLowerCase() !== cluster.representativeHex.toLowerCase() ||
    Math.abs(edit.hueShift) > 0.01 ||
    Math.abs(edit.saturation - 1) > 0.01 ||
    Math.abs(edit.brightness) > 0.005
  );
}

/**
 * Recolors a single pixel in perceptual OKLCH space while preserving relative shading & depth.
 * Works cleanly for Chromatic->Chromatic, Chromatic->White/Black, and Neutral->Chromatic.
 */
export function recolorPixelOklch(
  pixel: OklchColor,
  cluster: ColorCluster,
  target: OklchColor,
  edit: GroupEdit,
): [number, number, number] {
  const centerL = Math.min(0.94, Math.max(0.1, target.L + edit.brightness));
  const deltaL = pixel.L - cluster.meanL;

  // Asymmetric monotonic headroom compression so highlights never clip flat & shadows never crush
  const upRoom = Math.max(0.035, 0.985 - centerL);
  const downRoom = Math.max(0.035, centerL - 0.045);
  const origUp = Math.max(0.06, cluster.maxL - cluster.meanL);
  const origDown = Math.max(0.06, cluster.meanL - cluster.minL);

  let newL: number;
  if (deltaL >= 0) {
    newL = origUp <= upRoom ? centerL + deltaL : centerL + upRoom * (deltaL / origUp);
  } else {
    newL = origDown <= downRoom ? centerL + deltaL : centerL - downRoom * (-deltaL / origDown);
  }

  // If user chose an achromatic target (white / gray / black), output crisp neutral shading
  if (target.C < 0.012 || edit.saturation <= 0.001) {
    return oklchToSrgbGamutSafe(newL, 0, 0);
  }

  // Preserve subtle artistic hue shift across highlights/shadows on chromatic clusters
  const hueDrift = cluster.isNeutral ? 0 : wrap180(pixel.H - cluster.meanH) * 0.45;
  const newH = wrap360(target.H + edit.hueShift + hueDrift);

  // Preserve pixel's relative chroma richness
  const chromaRatio = cluster.isNeutral
    ? 1
    : Math.min(1.55, Math.max(0.35, pixel.C / Math.max(cluster.meanC, 0.04)));
  const newC = Math.max(0, target.C * chromaRatio * edit.saturation);

  return oklchToSrgbGamutSafe(newL, newC, newH);
}

/**
 * Renders the full recolored skin RGBA buffer (pure function, safe for Node tests & browser Canvas).
 */
export function renderRecoloredSkin(
  originalData: Uint8ClampedArray,
  width: number,
  height: number,
  pixelClusterMap: Int16Array,
  clusters: ColorCluster[],
  edits: Record<number, GroupEdit>,
  protectMask: Uint8Array,
  highlightClusterId: number | null = null,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(originalData.length);
  const pixelCount = width * height;

  // Precompute target OKLCH + active flags per cluster
  const clusterTargets: (OklchColor | null)[] = clusters.map((cluster) => {
    const edit = edits[cluster.id];
    if (!isGroupEdited(cluster, edit)) return null;
    return hexToOklch(edit.targetHex);
  });

  // Cache per-cluster RGB -> recolored RGB for speed (<1ms per full skin re-render!)
  const cacheMaps = clusters.map(() => new Map<number, [number, number, number]>());

  for (let i = 0; i < pixelCount; i++) {
    const off = i * 4;
    const a = originalData[off + 3];
    if (a === 0) {
      out[off] = 0;
      out[off + 1] = 0;
      out[off + 2] = 0;
      out[off + 3] = 0;
      continue;
    }

    const r = originalData[off];
    const g = originalData[off + 1];
    const b = originalData[off + 2];

    const clusterId = pixelClusterMap[i];
    let nr = r;
    let ng = g;
    let nb = b;

    if (clusterId >= 0 && protectMask[i] === 0) {
      const target = clusterTargets[clusterId];
      const edit = edits[clusterId];
      if (target && edit) {
        const x = i % width;
        const y = (i - x) / width;
        const region = getPixelRegion(x, y, height);

        if (regionMatchesPartMask(region, edit.partMask)) {
          const key = (r << 16) | (g << 8) | b;
          const cached = cacheMaps[clusterId].get(key);
          if (cached) {
            [nr, ng, nb] = cached;
          } else {
            const pOklch = srgbToOklch(r, g, b);
            const res = recolorPixelOklch(pOklch, clusters[clusterId], target, edit);
            cacheMaps[clusterId].set(key, res);
            [nr, ng, nb] = res;
          }
        }
      }
    }

    // Optional hover-to-highlight visual tint so user sees which pixels belong to a group
    if (highlightClusterId !== null) {
      if (clusterId === highlightClusterId) {
        // Luminous cyan highlight blend
        nr = Math.min(255, Math.round(nr * 0.52 + 56 * 0.48 + 24));
        ng = Math.min(255, Math.round(ng * 0.52 + 210 * 0.48 + 24));
        nb = Math.min(255, Math.round(nb * 0.52 + 255 * 0.48 + 24));
      } else {
        // Subtle dim on non-matching pixels for instant visual separation
        nr = Math.round(nr * 0.45);
        ng = Math.round(ng * 0.45);
        nb = Math.round(nb * 0.45);
      }
    }

    out[off] = nr;
    out[off + 1] = ng;
    out[off + 2] = nb;
    out[off + 3] = a;
  }

  return out;
}
