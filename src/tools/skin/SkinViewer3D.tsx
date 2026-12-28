import { useEffect, useRef, useState } from 'react';
import { Layers, Pause, Play, RotateCcw, User } from 'lucide-react';
import { IdleAnimation, SkinViewer, WalkingAnimation } from 'skinview3d';
import type { ThemeMode } from '../keybinds/types';
import type { SkinModelType } from './types';

interface SkinViewer3DProps {
  skinCanvas: HTMLCanvasElement | null;
  renderVersion: number;
  theme: ThemeMode;
  modelType: SkinModelType;
  showOuterLayer: boolean;
  onChangeModelType: (m: SkinModelType) => void;
  onToggleOuterLayer: () => void;
}

type PoseMode = 'idle' | 'walk' | 'paused';

export function SkinViewer3D({
  skinCanvas,
  renderVersion,
  theme,
  modelType,
  showOuterLayer,
  onChangeModelType,
  onToggleOuterLayer,
}: SkinViewer3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewerRef = useRef<SkinViewer | null>(null);
  const [pose, setPose] = useState<PoseMode>('idle');
  const [webglError, setWebglError] = useState<string | null>(null);

  // Initialize SkinViewer once
  useEffect(() => {
    const canvasEl = canvasRef.current;
    const containerEl = containerRef.current;
    if (!canvasEl || !containerEl) return;

    let viewer: SkinViewer | null = null;
    try {
      const rect = containerEl.getBoundingClientRect();
      viewer = new SkinViewer({
        canvas: canvasEl,
        width: Math.max(260, Math.floor(rect.width)),
        height: Math.max(320, Math.floor(rect.height)),
      });
      viewer.fov = 50;
      viewer.zoom = 0.85;
      viewer.animation = new IdleAnimation();
      viewer.controls.enablePan = false;
      viewerRef.current = viewer;
      setWebglError(null);
    } catch {
      setWebglError('3D WebGL viewer unavailable in this browser. Use the 2D view instead.');
      return;
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || !viewerRef.current) return;
      const w = Math.max(240, Math.floor(entry.contentRect.width));
      const h = Math.max(300, Math.floor(entry.contentRect.height));
      viewerRef.current.setSize(w, h);
    });
    observer.observe(containerEl);

    return () => {
      observer.disconnect();
      viewer?.dispose();
      viewerRef.current = null;
    };
  }, []);

  // Push live recolored skin canvas into skinview3d
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || !skinCanvas) return;
    void viewer.loadSkin(skinCanvas, { model: modelType });
  }, [skinCanvas, renderVersion, modelType]);

  // Toggle outer layer visibility
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.playerObject.skin.setOuterLayerVisible(showOuterLayer);
  }, [showOuterLayer, renderVersion]);

  // Toggle pose animation
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    if (pose === 'idle') {
      const anim = new IdleAnimation();
      anim.speed = 0.7;
      viewer.animation = anim;
    } else if (pose === 'walk') {
      const anim = new WalkingAnimation();
      anim.speed = 0.8;
      viewer.animation = anim;
    } else {
      viewer.animation = null;
    }
  }, [pose]);

  const handleResetCamera = () => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.resetCameraPose();
    viewer.zoom = 0.85;
  };

  return (
    <div
      className="flex flex-col overflow-hidden rounded-xl border"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Top 3D controls bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <span className="text-xs font-bold">3D</span>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Classic / Slim arm switcher */}
          <div
            className="flex items-center rounded-md p-0.5 text-[11px] font-semibold"
            style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
          >
            {(
              [
                ['default', 'Classic'],
                ['slim', 'Slim'],
              ] as const
            ).map(([val, label]) => {
              const active = modelType === val || (modelType === 'auto-detect' && val === 'default');
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => onChangeModelType(val)}
                  className="flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 transition-colors"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                        }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  <User className="h-3 w-3" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Outer layer toggle */}
          <button
            type="button"
            onClick={onToggleOuterLayer}
            aria-pressed={showOuterLayer}
            title="Toggle Outer Layer (Hat / Jacket / Sleeves)"
            className="flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors"
            style={
              showOuterLayer
                ? {
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)',
                    color: 'var(--accent)',
                  }
                : {
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-muted)',
                  }
            }
          >
            <Layers className="h-3 w-3" />
            <span>Overlay</span>
          </button>

          {/* Pose cycle */}
          <button
            type="button"
            onClick={() =>
              setPose((p) => (p === 'idle' ? 'walk' : p === 'walk' ? 'paused' : 'idle'))
            }
            title="Cycle animation: Idle / Walk / Paused"
            className="flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            {pose === 'paused' ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            <span className="capitalize">{pose}</span>
          </button>

          {/* Reset camera */}
          <button
            type="button"
            onClick={handleResetCamera}
            title="Reset 3D camera"
            aria-label="Reset 3D camera"
            className="cursor-pointer rounded-md border p-1"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* 3D Canvas Stage */}
      <div
        ref={containerRef}
        className="relative flex h-[380px] w-full items-center justify-center sm:h-[440px] xl:h-[520px] 2xl:h-[640px]"
        style={{
          background:
            theme === 'dark'
              ? 'radial-gradient(circle at 50% 38%, #1d2638 0%, #0d111a 78%)'
              : 'radial-gradient(circle at 50% 38%, #ffffff 0%, #dfe6f2 82%)',
        }}
      >
        {webglError ? (
          <p className="px-6 text-center text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            {webglError}
          </p>
        ) : (
          <canvas ref={canvasRef} className="block h-full w-full cursor-grab active:cursor-grabbing" />
        )}
      </div>
    </div>
  );
}
