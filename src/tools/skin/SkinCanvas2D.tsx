import { useEffect, useRef, useState } from 'react';
import { Eraser, Grid, Pipette, Shield, Trash2 } from 'lucide-react';
import type { Canvas2DTool, ColorCluster } from './types';
import { getPixelRegion, SKIN_UV_RECTS_64 } from './uvMap';

interface SkinCanvas2DProps {
  skinCanvas: HTMLCanvasElement | null;
  width: number;
  height: number;
  renderVersion: number;
  pixelClusterMap: Int16Array;
  clusters: ColorCluster[];
  protectMask: Uint8Array;
  protectedCount: number;
  tool: Canvas2DTool;
  brushSize: number;
  onChangeTool: (tool: Canvas2DTool) => void;
  onChangeBrushSize: (size: number) => void;
  onPickCluster: (clusterId: number) => void;
  onPaintProtect: (pixels: number[], protect: boolean) => void;
  onFinishStroke: () => void;
  onClearProtect: () => void;
}

export function SkinCanvas2D({
  skinCanvas,
  width,
  height,
  renderVersion,
  pixelClusterMap,
  clusters,
  protectMask,
  protectedCount,
  tool,
  brushSize,
  onChangeTool,
  onChangeBrushSize,
  onPickCluster,
  onPaintProtect,
  onFinishStroke,
  onClearProtect,
}: SkinCanvas2DProps) {
  const displayRef = useRef<HTMLCanvasElement>(null);
  const [showUvGrid, setShowUvGrid] = useState(false);
  const [isPainting, setIsPainting] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    partLabel: string;
    groupName: string | null;
    isProtected: boolean;
  } | null>(null);

  const scale = 6; // 64*6 = 384px crisp pixel grid

  // Redraw 2D canvas + protect overlay + optional UV guides
  useEffect(() => {
    const out = displayRef.current;
    if (!out || !skinCanvas) return;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    const cw = width * scale;
    const ch = height * scale;
    if (out.width !== cw || out.height !== ch) {
      out.width = cw;
      out.height = ch;
    }

    // Transparency checkerboard
    const tile = scale * 2;
    for (let y = 0; y < ch; y += tile) {
      for (let x = 0; x < cw; x += tile) {
        const alt = ((x / tile + y / tile) | 0) % 2 === 0;
        ctx.fillStyle = alt ? '#232938' : '#1b202c';
        ctx.fillRect(x, y, tile, tile);
      }
    }

    // Crisp pixelated skin texture
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(skinCanvas, 0, 0, cw, ch);

    // Draw red protection overlay on protected pixels
    for (let i = 0; i < width * height; i++) {
      if (protectMask[i] === 1) {
        const px = (i % width) * scale;
        const py = Math.floor(i / width) * scale;
        ctx.fillStyle = 'rgba(239, 68, 68, 0.48)';
        ctx.fillRect(px, py, scale, scale);
        ctx.strokeStyle = 'rgba(254, 202, 202, 0.85)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, scale - 1, scale - 1);
      }
    }

    // Optional Minecraft UV region overlay
    if (showUvGrid) {
      ctx.save();
      ctx.font = '700 9px Inter, sans-serif';
      for (const rect of SKIN_UV_RECTS_64) {
        if (rect.y >= height) continue;
        ctx.strokeStyle =
          rect.layer === 'outer' ? 'rgba(56, 189, 248, 0.7)' : 'rgba(16, 185, 129, 0.75)';
        ctx.lineWidth = 1;
        ctx.strokeRect(
          rect.x * scale + 0.5,
          rect.y * scale + 0.5,
          rect.w * scale - 1,
          rect.h * scale - 1,
        );
        ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
        ctx.fillRect(rect.x * scale + 2, rect.y * scale + 2, 42, 13);
        ctx.fillStyle = rect.layer === 'outer' ? '#7dd3fc' : '#6ee7b7';
        ctx.fillText(rect.label, rect.x * scale + 5, rect.y * scale + 11);
      }
      ctx.restore();
    }
  }, [skinCanvas, width, height, renderVersion, protectMask, showUvGrid]);

  const getPixelCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = displayRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * width);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * height);
    if (x < 0 || x >= width || y < 0 || y >= height) return null;
    return { x, y };
  };

  const getBrushIndices = (cx: number, cy: number): number[] => {
    const indices: number[] = [];
    const half = Math.floor(brushSize / 2);
    const startOffset = -half;
    const endOffset = startOffset + brushSize - 1;
    for (let dy = startOffset; dy <= endOffset; dy++) {
      for (let dx = startOffset; dx <= endOffset; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          indices.push(ny * width + nx);
        }
      }
    }
    return indices;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getPixelCoords(e);
    if (!pt) return;

    if (tool === 'pick') {
      const cid = pixelClusterMap[pt.y * width + pt.x];
      if (cid >= 0) onPickCluster(cid);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setIsPainting(true);
    onPaintProtect(getBrushIndices(pt.x, pt.y), tool === 'protect');
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getPixelCoords(e);
    if (!pt) {
      setHoverInfo(null);
      return;
    }

    const idx = pt.y * width + pt.x;
    const cid = pixelClusterMap[idx];
    const region = getPixelRegion(pt.x, pt.y, height);
    const partLabel = `${region.part[0].toUpperCase()}${region.part.slice(1)} · ${
      region.layer === 'outer' ? 'Outer' : 'Base'
    }`;
    setHoverInfo({
      x: pt.x,
      y: pt.y,
      partLabel,
      groupName: cid >= 0 ? (clusters[cid]?.name ?? null) : null,
      isProtected: protectMask[idx] === 1,
    });

    if (isPainting && (tool === 'protect' || tool === 'unprotect')) {
      onPaintProtect(getBrushIndices(pt.x, pt.y), tool === 'protect');
    }
  };

  const handlePointerUp = () => {
    if (isPainting) {
      setIsPainting(false);
      onFinishStroke();
    }
  };

  return (
    <div
      className="flex flex-col overflow-hidden rounded-xl border"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Top 2D Tool Controls */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center gap-1">
          <div
            className="flex items-center rounded-md p-0.5 text-[11px] font-semibold"
            style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
          >
            <button
              type="button"
              onClick={() => onChangeTool('pick')}
              className="flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 transition-colors"
              style={
                tool === 'pick'
                  ? { backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              <Pipette className="h-3 w-3" />
              <span>Pick</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTool('protect')}
              className="flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 transition-colors"
              style={
                tool === 'protect'
                  ? { backgroundColor: 'rgba(239, 68, 68, 0.18)', color: '#ef4444' }
                  : { color: 'var(--text-muted)' }
              }
            >
              <Shield className="h-3 w-3" />
              <span>Protect</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTool('unprotect')}
              className="flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 transition-colors"
              style={
                tool === 'unprotect'
                  ? { backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              <Eraser className="h-3 w-3" />
              <span>Erase</span>
            </button>
          </div>

          {(tool === 'protect' || tool === 'unprotect') && (
            <div className="ml-1 flex items-center gap-1 text-[11px]">
              {[1, 2, 3].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onChangeBrushSize(sz)}
                  className="cursor-pointer rounded border px-1.5 py-0.5 font-mono-key font-bold"
                  style={
                    brushSize === sz
                      ? {
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--accent)',
                          color: 'var(--accent)',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface-subtle)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }
                  }
                >
                  {sz}px
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {protectedCount > 0 && (
            <button
              type="button"
              onClick={onClearProtect}
              title="Clear all protected pixels"
              className="flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                borderColor: 'rgba(239, 68, 68, 0.35)',
                color: '#ef4444',
              }}
            >
              <Trash2 className="h-3 w-3" />
              <span>{protectedCount}px</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowUvGrid((g) => !g)}
            aria-pressed={showUvGrid}
            title="Toggle UV body-part guides"
            className="flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold"
            style={
              showUvGrid
                ? {
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent)',
                  }
                : {
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-muted)',
                  }
            }
          >
            <Grid className="h-3 w-3" />
            <span>UV Map</span>
          </button>
        </div>
      </div>

      {/* 2D Canvas Display */}
      <div
        className="flex flex-1 items-center justify-center p-4"
        style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
      >
        <canvas
          ref={displayRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            setHoverInfo(null);
            handlePointerUp();
          }}
          className="pixelated h-auto max-h-[384px] w-full max-w-[384px] touch-none rounded-md border shadow-md xl:max-h-[460px] xl:max-w-[460px] 2xl:max-h-[580px] 2xl:max-w-[580px]"
          style={{
            borderColor: 'var(--border-strong)',
            cursor: tool === 'pick' ? 'crosshair' : 'cell',
          }}
        />
      </div>

      {/* Footer Pixel Inspector HUD (only shown while hovering a pixel) */}
      {hoverInfo && (
        <div
          className="flex items-center justify-between border-t px-3 py-1.5 text-[11px]"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <span>
            ({hoverInfo.x}, {hoverInfo.y}) · {hoverInfo.partLabel}
          </span>
          <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            {hoverInfo.isProtected ? 'Protected · ' : ''}
            {hoverInfo.groupName ?? 'Transparent'}
          </span>
        </div>
      )}
    </div>
  );
}
