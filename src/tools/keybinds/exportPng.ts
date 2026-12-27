import { ITEMS } from './items';
import { KITS_BY_ID } from './kits';
import type { KeybindsState, ThemeMode } from './types';

interface ExportOptions {
  state: KeybindsState;
  visibleKitIds: string[];
  theme: ThemeMode;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load image: ${src}`));
    img.src = src;
  });
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function exportKeybindsPng({ state, visibleKitIds, theme }: ExportOptions): Promise<void> {
  const isDark = theme === 'dark';
  const palette = isDark
    ? {
        bg: '#0b0e14',
        card: '#121722',
        cardBorder: '#232c3f',
        textPrimary: '#f1f5f9',
        textMuted: '#94a3b8',
        accent: '#10b981',
        barBg: '#1f2430',
        barOuter: '#090b10',
        barLight: '#3d465c',
        barDark: '#0f1219',
        slotBg: '#2a3040',
        slotDark: '#141821',
        slotLight: '#4a556e',
        keyBg: '#1a2130',
        keyBorder: '#323e57',
        keyShadow: '#0a0d14',
      }
    : {
        bg: '#f1f4f9',
        card: '#ffffff',
        cardBorder: '#d5dde9',
        textPrimary: '#0f172a',
        textMuted: '#64748b',
        accent: '#059669',
        barBg: '#c6c6c6',
        barOuter: '#262933',
        barLight: '#ffffff',
        barDark: '#555555',
        slotBg: '#8b8b8b',
        slotDark: '#373737',
        slotLight: '#ffffff',
        keyBg: '#ffffff',
        keyBorder: '#cbd5e1',
        keyShadow: '#94a3b8',
      };

  // Preload every unique texture used by visible kits
  const texturePaths = new Set<string>();
  for (const kitId of visibleKitIds) {
    const kit = KITS_BY_ID[kitId];
    const layout = state.layouts[kitId];
    if (!kit || !layout) continue;
    const iconItem = ITEMS[kit.iconItemId];
    if (iconItem) texturePaths.add(iconItem.texture);
    for (const id of [...layout.hotbar, layout.offhand]) {
      if (id && ITEMS[id]) texturePaths.add(ITEMS[id].texture);
    }
  }

  const loadedImages = new Map<string, HTMLImageElement>();
  await Promise.all(
    Array.from(texturePaths).map(async (src) => {
      try {
        loadedImages.set(src, await loadImage(src));
      } catch {
        // Skip missing image gracefully
      }
    }),
  );

  // Layout geometry (CSS px, rendered at 2x HiDPI)
  const padX = 28;
  const padY = 26;
  const headerH = 44;
  const labelW = 204;
  const gap = 14;
  const slotSize = 54;
  const slotGap = 2;
  const framePad = 5;
  const hotbarW = 9 * slotSize + 8 * slotGap + framePad * 2;
  const offhandW = slotSize + framePad * 2;
  const rowH = slotSize + framePad * 2 + 14;
  const rowGap = 8;
  const keyRowH = 62;

  const contentW = labelW + gap + hotbarW + (state.showOffhand ? gap + offhandW : 0);
  const width = contentW + padX * 2;
  const height =
    padY * 2 +
    headerH +
    visibleKitIds.length * rowH +
    Math.max(0, visibleKitIds.length - 1) * rowGap +
    16 +
    keyRowH;

  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // Header
  ctx.fillStyle = palette.textPrimary;
  ctx.font = '700 20px Inter, system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('CraftLab — PvP Keybinds', padX, padY);

  // Draw a single beveled Minecraft slot + item
  const drawSlot = (x: number, y: number, itemId: string | null) => {
    ctx.fillStyle = palette.slotBg;
    ctx.fillRect(x, y, slotSize, slotSize);

    // Top & Left dark bevel
    ctx.fillStyle = palette.slotDark;
    ctx.fillRect(x, y, slotSize, 2);
    ctx.fillRect(x, y, 2, slotSize);

    // Bottom & Right light bevel
    ctx.fillStyle = palette.slotLight;
    ctx.fillRect(x, y + slotSize - 2, slotSize, 2);
    ctx.fillRect(x + slotSize - 2, y, 2, slotSize);

    if (!itemId) return;
    const item = ITEMS[itemId];
    if (!item) return;
    const img = loadedImages.get(item.texture);
    if (img) {
      ctx.imageSmoothingEnabled = false;
      const iconSize = 36;
      const ix = Math.round(x + (slotSize - iconSize) / 2);
      const iy = Math.round(y + (slotSize - iconSize) / 2);
      ctx.drawImage(img, ix, iy, iconSize, iconSize);
    }

    if (item.badge) {
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#000000';
      ctx.fillText(item.badge, x + slotSize - 4, y + slotSize - 3);
      ctx.fillStyle = item.badgeColor ?? '#ffffff';
      ctx.fillText(item.badge, x + slotSize - 5, y + slotSize - 4);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
    }
  };

  const drawHotbarFrame = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = palette.barOuter;
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = palette.barBg;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = palette.barLight;
    ctx.fillRect(x, y, w, 2);
    ctx.fillRect(x, y, 2, h);
    ctx.fillStyle = palette.barDark;
    ctx.fillRect(x, y + h - 2, w, 2);
    ctx.fillRect(x + w - 2, y, 2, h);
  };

  // Draw each kit row
  let curY = padY + headerH;
  const hotbarX = padX + labelW + gap;
  const offhandX = hotbarX + hotbarW + gap;

  for (const kitId of visibleKitIds) {
    const kit = KITS_BY_ID[kitId];
    const layout = state.layouts[kitId];
    if (!kit || !layout) continue;

    // Row card
    roundRectPath(ctx, padX - 8, curY, contentW + 16, rowH, 10);
    ctx.fillStyle = palette.card;
    ctx.fill();
    ctx.strokeStyle = palette.cardBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Kit icon + text
    const iconItem = ITEMS[kit.iconItemId];
    const iconImg = iconItem ? loadedImages.get(iconItem.texture) : undefined;
    const iconBoxY = curY + Math.round((rowH - 34) / 2);
    roundRectPath(ctx, padX + 4, iconBoxY, 34, 34, 8);
    ctx.fillStyle = isDark ? '#1a2130' : '#f1f5f9';
    ctx.fill();
    if (iconImg) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(iconImg, padX + 9, iconBoxY + 5, 24, 24);
    }

    ctx.fillStyle = palette.textPrimary;
    ctx.font = '700 13px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(kit.name, padX + 46, curY + Math.round(rowH / 2));
    ctx.textBaseline = 'top';

    // 9-slot hotbar
    const frameY = curY + 7;
    const frameH = slotSize + framePad * 2;
    drawHotbarFrame(hotbarX, frameY, hotbarW, frameH);
    for (let i = 0; i < 9; i++) {
      const sx = hotbarX + framePad + i * (slotSize + slotGap);
      drawSlot(sx, frameY + framePad, layout.hotbar[i]);
    }

    // Optional Offhand
    if (state.showOffhand) {
      drawHotbarFrame(offhandX, frameY, offhandW, frameH);
      drawSlot(offhandX + framePad, frameY + framePad, layout.offhand);
    }

    curY += rowH + rowGap;
  }

  // Footer Keybinds Row
  const keyY = curY + 8;
  roundRectPath(ctx, padX - 8, keyY, contentW + 16, keyRowH, 10);
  ctx.fillStyle = palette.card;
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = palette.textPrimary;
  ctx.font = '700 14px Inter, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('Keybinds', padX + 10, keyY + Math.round(keyRowH / 2));
  ctx.textBaseline = 'top';

  const drawKeycap = (x: number, label: string) => {
    // Shadow
    roundRectPath(ctx, x + 2, keyY + 16, slotSize - 4, 34, 6);
    ctx.fillStyle = palette.keyShadow;
    ctx.fill();

    // Cap
    roundRectPath(ctx, x + 2, keyY + 13, slotSize - 4, 34, 6);
    ctx.fillStyle = palette.keyBg;
    ctx.fill();
    ctx.strokeStyle = palette.keyBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = palette.textPrimary;
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + slotSize / 2, keyY + 30);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  };

  for (let i = 0; i < 9; i++) {
    const sx = hotbarX + framePad + i * (slotSize + slotGap);
    drawKeycap(sx, state.keybinds[i]);
  }
  if (state.showOffhand) {
    drawKeycap(offhandX + framePad, state.offhandKeybind);
  }

  // Trigger download
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.download = 'craftlab-keybinds.png';
  link.href = dataUrl;
  link.click();
}
