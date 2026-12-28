import { DEFAULT_PART_MASK, type GroupEdit, type SkinModelType, type ViewMode } from './types';

export const SKIN_STORAGE_KEY = 'mc-toolkit:skin:v1';
export const ACTIVE_TAB_STORAGE_KEY = 'mc-toolkit:active-tab:v1';

export interface PersistedSkinState {
  version: 1;
  skinDataUrl: string;
  fileName: string;
  sensitivity: number;
  edits: Record<number, GroupEdit>;
  protectedIndices: number[];
  viewMode: ViewMode;
  modelType: SkinModelType;
  showOuterLayer: boolean;
}

export function encodeProtectMask(mask: Uint8Array): number[] {
  const indices: number[] = [];
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] === 1) indices.push(i);
  }
  return indices;
}

export function decodeProtectMask(indices: unknown, length: number): Uint8Array {
  const mask = new Uint8Array(length);
  if (!Array.isArray(indices)) return mask;
  for (const idx of indices) {
    if (typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx < length) {
      mask[idx] = 1;
    }
  }
  return mask;
}

export function imageDataToDataUrl(imageData: ImageData): string {
  const canvas = document.createElement('canvas');
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}

export function loadImageDataFromDataUrl(dataUrl: string): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const valid =
        (img.width === 64 && img.height === 64) || (img.width === 64 && img.height === 32);
      if (!valid) {
        reject(new Error('Invalid saved skin dimensions'));
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0);
      resolve(ctx.getImageData(0, 0, img.width, img.height));
    };
    img.onerror = () => reject(new Error('Failed to decode saved skin PNG'));
    img.src = dataUrl;
  });
}

function sanitizeGroupEdit(raw: unknown): GroupEdit | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as Partial<GroupEdit>;
  if (typeof e.targetHex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(e.targetHex)) return null;

  const pm = e.partMask && typeof e.partMask === 'object' ? e.partMask : DEFAULT_PART_MASK;
  return {
    enabled: typeof e.enabled === 'boolean' ? e.enabled : true,
    targetHex: e.targetHex,
    hueShift:
      typeof e.hueShift === 'number' && Number.isFinite(e.hueShift)
        ? Math.max(-180, Math.min(180, e.hueShift))
        : 0,
    saturation:
      typeof e.saturation === 'number' && Number.isFinite(e.saturation)
        ? Math.max(0, Math.min(2, e.saturation))
        : 1,
    brightness:
      typeof e.brightness === 'number' && Number.isFinite(e.brightness)
        ? Math.max(-0.45, Math.min(0.45, e.brightness))
        : 0,
    partMask: {
      head: typeof pm.head === 'boolean' ? pm.head : true,
      torso: typeof pm.torso === 'boolean' ? pm.torso : true,
      arms: typeof pm.arms === 'boolean' ? pm.arms : true,
      legs: typeof pm.legs === 'boolean' ? pm.legs : true,
      outerLayer: typeof pm.outerLayer === 'boolean' ? pm.outerLayer : true,
    },
  };
}

export function sanitizePersistedSkinState(raw: unknown): PersistedSkinState | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Partial<PersistedSkinState>;

  if (typeof data.skinDataUrl !== 'string' || !data.skinDataUrl.startsWith('data:image/png')) {
    return null;
  }

  const fileName =
    typeof data.fileName === 'string' && data.fileName.trim()
      ? data.fileName.trim().slice(0, 120)
      : 'skin.png';

  const sensitivity =
    typeof data.sensitivity === 'number' && Number.isInteger(data.sensitivity)
      ? Math.max(1, Math.min(10, data.sensitivity))
      : 5;

  const edits: Record<number, GroupEdit> = {};
  if (data.edits && typeof data.edits === 'object') {
    for (const [k, v] of Object.entries(data.edits)) {
      const id = Number(k);
      if (!Number.isInteger(id) || id < 0) continue;
      const clean = sanitizeGroupEdit(v);
      if (clean) edits[id] = clean;
    }
  }

  const protectedIndices = Array.isArray(data.protectedIndices)
    ? data.protectedIndices.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 4096)
    : [];

  const viewMode: ViewMode =
    data.viewMode === 'split' || data.viewMode === '3d' || data.viewMode === '2d'
      ? data.viewMode
      : 'split';

  const modelType: SkinModelType =
    data.modelType === 'auto-detect' || data.modelType === 'default' || data.modelType === 'slim'
      ? data.modelType
      : 'auto-detect';

  const showOuterLayer = typeof data.showOuterLayer === 'boolean' ? data.showOuterLayer : true;

  return {
    version: 1,
    skinDataUrl: data.skinDataUrl,
    fileName,
    sensitivity,
    edits,
    protectedIndices,
    viewMode,
    modelType,
    showOuterLayer,
  };
}

export function loadPersistedSkinState(): PersistedSkinState | null {
  try {
    const raw = window.localStorage.getItem(SKIN_STORAGE_KEY);
    if (!raw) return null;
    return sanitizePersistedSkinState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function savePersistedSkinState(state: PersistedSkinState): void {
  try {
    window.localStorage.setItem(SKIN_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function clearPersistedSkinState(): void {
  try {
    window.localStorage.removeItem(SKIN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function loadActiveTool(): 'keybinds' | 'skin' {
  try {
    const saved = window.localStorage.getItem(ACTIVE_TAB_STORAGE_KEY);
    if (saved === 'skin' || saved === 'keybinds') return saved;
  } catch {
    // ignore
  }
  return 'keybinds';
}

export function saveActiveTool(tool: 'keybinds' | 'skin'): void {
  try {
    window.localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, tool);
  } catch {
    // ignore
  }
}
