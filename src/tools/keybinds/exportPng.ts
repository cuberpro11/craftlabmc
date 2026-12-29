import { evaluateRowConflicts } from './conflicts';
import { FINGERS, FINGERS_BY_ID } from './fingers';
import { ITEMS } from './items';
import { KITS_BY_ID } from './kits';
import type { FingerId, KeybindsState, KitRowInstance, SlotConflict, ThemeMode } from './types';

interface ExportOptions {
  state: KeybindsState;
  visibleRows: KitRowInstance[];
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

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawConflictX(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfSize: number,
  color: string,
  lineW: number,
) {
  ctx.save();
  ctx.lineCap = 'round';

  // Dark outline for contrast
  ctx.strokeStyle = '#090b10';
  ctx.lineWidth = lineW + 3;
  ctx.beginPath();
  ctx.moveTo(cx - halfSize, cy - halfSize);
  ctx.lineTo(cx + halfSize, cy + halfSize);
  ctx.moveTo(cx + halfSize, cy - halfSize);
  ctx.lineTo(cx - halfSize, cy + halfSize);
  ctx.stroke();

  // Rule color stroke
  ctx.strokeStyle = color;
  ctx.lineWidth = lineW;
  ctx.beginPath();
  ctx.moveTo(cx - halfSize, cy - halfSize);
  ctx.lineTo(cx + halfSize, cy + halfSize);
  ctx.moveTo(cx + halfSize, cy - halfSize);
  ctx.lineTo(cx - halfSize, cy + halfSize);
  ctx.stroke();
  ctx.restore();
}

export async function exportKeybindsPng({
  state,
  visibleRows,
  theme,
}: ExportOptions): Promise<void> {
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

  // Preload every unique texture used by visible rows
  const texturePaths = new Set<string>();
  for (const row of visibleRows) {
    const kit = KITS_BY_ID[row.baseKitId];
    const layout = state.layouts[row.rowId];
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

  // Determine which fingers are actively used for the legend
  const usedFingerIds = new Set<FingerId>();
  if (state.showFingerColors) {
    for (const f of state.slotFingers) {
      if (f) usedFingerIds.add(f);
    }
    if (state.showOffhand && state.offhandFinger) {
      usedFingerIds.add(state.offhandFinger);
    }
  }
  const hasFingerLegend = usedFingerIds.size > 0;

  // Layout geometry (CSS px, rendered at 2x HiDPI)
  const padX = 28;
  const padY = 26;
  const headerH = hasFingerLegend ? 54 : 44;
  const labelW = 216;
  const gap = 14;
  const slotSize = 54;
  const slotGap = 2;
  const framePad = 5;
  const hotbarW = 9 * slotSize + 8 * slotGap + framePad * 2;
  const offhandW = slotSize + framePad * 2;
  const rowH = slotSize + framePad * 2 + 14;
  const rowGap = 8;
  const keyRowH = hasFingerLegend ? 78 : 62;

  const contentW = labelW + gap + hotbarW + (state.showOffhand ? gap + offhandW : 0);
  const width = contentW + padX * 2;
  const height =
    padY * 2 +
    headerH +
    visibleRows.length * rowH +
    Math.max(0, visibleRows.length - 1) * rowGap +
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

  // Compact Finger Legend on the right side of header
  if (hasFingerLegend) {
    const activeFingers = FINGERS.filter((f) => usedFingerIds.has(f.id));
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    let lx = width - padX;
    for (let i = activeFingers.length - 1; i >= 0; i--) {
      const f = activeFingers[i];
      const textW = ctx.measureText(f.label).width;
      const pillW = textW + 24;
      lx -= pillW;
      roundRectPath(ctx, lx, padY + 1, pillW, 22, 6);
      ctx.fillStyle = hexToRgba(f.color, isDark ? 0.2 : 0.16);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(f.color, 0.65);
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(lx + 10, padY + 12, 4, 0, Math.PI * 2);
      ctx.fillStyle = f.color;
      ctx.fill();

      ctx.fillStyle = palette.textPrimary;
      ctx.textBaseline = 'middle';
      ctx.fillText(f.label, lx + 18, padY + 12);
      ctx.textBaseline = 'top';
      lx -= 8;
    }
  }

  // Draw a single beveled Minecraft slot + optional finger column tint + item + conflict X overlay
  const drawSlot = (
    x: number,
    y: number,
    itemId: string | null,
    fingerId: FingerId | null,
    conflicts: SlotConflict[],
  ) => {
    ctx.fillStyle = palette.slotBg;
    ctx.fillRect(x, y, slotSize, slotSize);

    const finger = state.showFingerColors && fingerId ? FINGERS_BY_ID[fingerId] : null;
    if (finger) {
      ctx.fillStyle = hexToRgba(finger.color, isDark ? 0.34 : 0.36);
      ctx.fillRect(x, y, slotSize, slotSize);
    }

    // Top & Left dark bevel
    ctx.fillStyle = palette.slotDark;
    ctx.fillRect(x, y, slotSize, 2);
    ctx.fillRect(x, y, 2, slotSize);

    // Bottom & Right light bevel
    ctx.fillStyle = palette.slotLight;
    ctx.fillRect(x, y + slotSize - 2, slotSize, 2);
    ctx.fillRect(x + slotSize - 2, y, 2, slotSize);

    if (finger) {
      ctx.strokeStyle = hexToRgba(finger.color, 0.72);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2.5, y + 2.5, slotSize - 5, slotSize - 5);
      ctx.fillStyle = finger.color;
      ctx.fillRect(x + 2, y + slotSize - 5, slotSize - 4, 3);
    }

    if (itemId) {
      const item = ITEMS[itemId];
      if (item) {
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
          ctx.fillText(item.badge, x + slotSize - 4, y + slotSize - 5);
          ctx.fillStyle = item.badgeColor ?? '#ffffff';
          ctx.fillText(item.badge, x + slotSize - 5, y + slotSize - 6);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
        }
      }
    }

    // Color-coded Same-Finger Conflict X overlays
    if (conflicts.length === 1) {
      drawConflictX(ctx, x + slotSize / 2, y + slotSize / 2, 14, conflicts[0].color, 3.6);
    } else if (conflicts.length >= 2) {
      const offsets: [number, number][] = [
        [slotSize * 0.32, slotSize * 0.34],
        [slotSize * 0.68, slotSize * 0.34],
        [slotSize * 0.32, slotSize * 0.66],
        [slotSize * 0.68, slotSize * 0.66],
      ];
      conflicts.slice(0, 4).forEach((c, idx) => {
        const [ox, oy] = offsets[idx];
        drawConflictX(ctx, x + ox, y + oy, 7, c.color, 2.6);
      });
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

  // Draw each visible kit row
  let curY = padY + headerH;
  const hotbarX = padX + labelW + gap;
  const offhandX = hotbarX + hotbarW + gap;

  for (const row of visibleRows) {
    const kit = KITS_BY_ID[row.baseKitId];
    const layout = state.layouts[row.rowId];
    if (!kit || !layout) continue;

    const evalResult = evaluateRowConflicts(
      layout,
      state.sameFingerRules[row.baseKitId],
      state.slotFingers,
      state.offhandFinger,
      state.showOffhand,
    );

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
    ctx.fillText(row.label ?? kit.name, padX + 46, curY + Math.round(rowH / 2));
    ctx.textBaseline = 'top';

    // 9-slot hotbar
    const frameY = curY + 7;
    const frameH = slotSize + framePad * 2;
    drawHotbarFrame(hotbarX, frameY, hotbarW, frameH);
    for (let i = 0; i < 9; i++) {
      const sx = hotbarX + framePad + i * (slotSize + slotGap);
      drawSlot(
        sx,
        frameY + framePad,
        layout.hotbar[i],
        state.slotFingers[i],
        evalResult.hotbarConflicts[i],
      );
    }

    // Optional Offhand
    if (state.showOffhand) {
      drawHotbarFrame(offhandX, frameY, offhandW, frameH);
      drawSlot(
        offhandX + framePad,
        frameY + framePad,
        layout.offhand,
        state.offhandFinger,
        evalResult.offhandConflicts,
      );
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

  const drawKeycap = (x: number, label: string, fingerId: FingerId | null) => {
    const finger = state.showFingerColors && fingerId ? FINGERS_BY_ID[fingerId] : null;
    const capTop = hasFingerLegend ? keyY + 11 : keyY + 13;

    // Shadow
    roundRectPath(ctx, x + 2, capTop + 3, slotSize - 4, 34, 6);
    ctx.fillStyle = palette.keyShadow;
    ctx.fill();

    // Cap
    roundRectPath(ctx, x + 2, capTop, slotSize - 4, 34, 6);
    ctx.fillStyle = finger ? hexToRgba(finger.color, isDark ? 0.22 : 0.18) : palette.keyBg;
    ctx.fill();
    ctx.strokeStyle = finger ? finger.color : palette.keyBorder;
    ctx.lineWidth = finger ? 1.5 : 1;
    ctx.stroke();

    ctx.fillStyle = palette.textPrimary;
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + slotSize / 2, capTop + 17);

    // Finger pill underneath keycap
    if (finger) {
      const pillY = capTop + 40;
      roundRectPath(ctx, x + 2, pillY, slotSize - 4, 16, 4);
      ctx.fillStyle = hexToRgba(finger.color, isDark ? 0.24 : 0.18);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(finger.color, 0.65);
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = isDark ? finger.color : palette.textPrimary;
      ctx.font = '700 9px Inter, system-ui, sans-serif';
      ctx.fillText(finger.shortLabel, x + slotSize / 2, pillY + 8.5);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  };

  for (let i = 0; i < 9; i++) {
    const sx = hotbarX + framePad + i * (slotSize + slotGap);
    drawKeycap(sx, state.keybinds[i], state.slotFingers[i]);
  }
  if (state.showOffhand) {
    drawKeycap(offhandX + framePad, state.offhandKeybind, state.offhandFinger);
  }

  // Trigger download
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.download = 'craftlab-keybinds.png';
  link.href = dataUrl;
  link.click();
}
