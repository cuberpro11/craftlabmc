import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Eye,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import type { ThemeMode } from '../keybinds/types';
import { ColorGroupCard } from './ColorGroupCard';
import { SkinCanvas2D } from './SkinCanvas2D';
import { SkinUploadZone } from './SkinUploadZone';
import { SkinViewer3D } from './SkinViewer3D';
import {
  clusterSkinColors,
  createDefaultGroupEdit,
  isGroupEdited,
  renderRecoloredSkin,
} from './colorEngine';
import {
  clearPersistedSkinState,
  decodeProtectMask,
  encodeProtectMask,
  imageDataToDataUrl,
  loadImageDataFromDataUrl,
  loadPersistedSkinState,
  savePersistedSkinState,
} from './storage';
import type {
  Canvas2DTool,
  GroupEdit,
  SkinEditorSnapshot,
  SkinModelType,
  ViewMode,
} from './types';

interface SkinRecolorEditorProps {
  theme: ThemeMode;
}

function cloneEdits(edits: Record<number, GroupEdit>): Record<number, GroupEdit> {
  const out: Record<number, GroupEdit> = {};
  for (const [k, v] of Object.entries(edits)) {
    out[Number(k)] = {
      ...v,
      partMask: { ...v.partMask },
    };
  }
  return out;
}

function cloneSnapshot(snap: SkinEditorSnapshot): SkinEditorSnapshot {
  return {
    sensitivity: snap.sensitivity,
    edits: cloneEdits(snap.edits),
    protectMask: new Uint8Array(snap.protectMask),
  };
}

export function SkinRecolorEditor({ theme }: SkinRecolorEditorProps) {
  const [originalSkin, setOriginalSkin] = useState<ImageData | null>(null);
  const [originalDataUrl, setOriginalDataUrl] = useState<string>('');
  const [fileName, setFileName] = useState<string>('skin.png');
  const [isHydrating, setIsHydrating] = useState<boolean>(() => Boolean(loadPersistedSkinState()));

  const [sensitivity, setSensitivity] = useState<number>(5);
  const [edits, setEdits] = useState<Record<number, GroupEdit>>({});
  const [protectMask, setProtectMask] = useState<Uint8Array>(() => new Uint8Array(64 * 64));

  const [history, setHistory] = useState<SkinEditorSnapshot[]>([]);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);

  const [expandedGroupId, setExpandedGroupId] = useState<number | null>(0);
  const [hoveredClusterId, setHoveredClusterId] = useState<number | null>(null);
  const [showOriginal, setShowOriginal] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [modelType, setModelType] = useState<SkinModelType>('auto-detect');
  const [showOuterLayer, setShowOuterLayer] = useState<boolean>(true);
  const [canvas2DTool, setCanvas2DTool] = useState<Canvas2DTool>('pick');
  const [brushSize, setBrushSize] = useState<number>(1);
  const [renderVersion, setRenderVersion] = useState<number>(0);

  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const quickUploadRef = useRef<HTMLInputElement>(null);

  // Auto-open saved skin & edits from localStorage on mount
  useEffect(() => {
    const saved = loadPersistedSkinState();
    if (!saved) {
      setIsHydrating(false);
      return;
    }

    let cancelled = false;
    loadImageDataFromDataUrl(saved.skinDataUrl)
      .then((imageData) => {
        if (cancelled) return;
        const clustered = clusterSkinColors(
          imageData.data,
          imageData.width,
          imageData.height,
          saved.sensitivity,
        );
        const restoredEdits: Record<number, GroupEdit> = {};
        for (const c of clustered.clusters) {
          restoredEdits[c.id] = saved.edits[c.id] ?? createDefaultGroupEdit(c);
        }
        const restoredMask = decodeProtectMask(
          saved.protectedIndices,
          imageData.width * imageData.height,
        );

        setOriginalSkin(imageData);
        setOriginalDataUrl(saved.skinDataUrl);
        setFileName(saved.fileName);
        setSensitivity(saved.sensitivity);
        setEdits(restoredEdits);
        setProtectMask(restoredMask);
        setViewMode(saved.viewMode);
        setModelType(saved.modelType);
        setShowOuterLayer(saved.showOuterLayer);
        setExpandedGroupId(clustered.clusters[0]?.id ?? null);

        const snap: SkinEditorSnapshot = {
          sensitivity: saved.sensitivity,
          edits: restoredEdits,
          protectMask: restoredMask,
        };
        setHistory([cloneSnapshot(snap)]);
        setHistoryIdx(0);
      })
      .catch(() => {
        if (!cancelled) {
          clearPersistedSkinState();
        }
      })
      .finally(() => {
        if (!cancelled) setIsHydrating(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-save skin + edits + protect mask + view preferences to localStorage
  useEffect(() => {
    if (isHydrating || !originalSkin || !originalDataUrl) return;
    savePersistedSkinState({
      version: 1,
      skinDataUrl: originalDataUrl,
      fileName,
      sensitivity,
      edits,
      protectedIndices: encodeProtectMask(protectMask),
      viewMode,
      modelType,
      showOuterLayer,
    });
  }, [
    isHydrating,
    originalSkin,
    originalDataUrl,
    fileName,
    sensitivity,
    edits,
    protectMask,
    viewMode,
    modelType,
    showOuterLayer,
  ]);

  // Cluster colors whenever skin or grouping sensitivity changes
  const clusterResult = useMemo(() => {
    if (!originalSkin) return null;
    return clusterSkinColors(
      originalSkin.data,
      originalSkin.width,
      originalSkin.height,
      sensitivity,
    );
  }, [originalSkin, sensitivity]);

  const clusters = clusterResult?.clusters ?? [];
  const pixelClusterMap = useMemo(
    () => clusterResult?.pixelClusterMap ?? new Int16Array(0),
    [clusterResult],
  );

  // Count protected pixels
  const protectedCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < protectMask.length; i++) {
      if (protectMask[i] === 1) count++;
    }
    return count;
  }, [protectMask]);

  const editedCount = useMemo(
    () => clusters.filter((c) => isGroupEdited(c, edits[c.id])).length,
    [clusters, edits],
  );

  const pushSnapshot = useCallback(
    (snap: SkinEditorSnapshot) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        const next = [...sliced, cloneSnapshot(snap)].slice(-40);
        setHistoryIdx(next.length - 1);
        return next;
      });
    },
    [historyIdx],
  );

  const handleSkinLoaded = useCallback((imageData: ImageData, name: string) => {
    const initialSensitivity = 5;
    const initialClusters = clusterSkinColors(
      imageData.data,
      imageData.width,
      imageData.height,
      initialSensitivity,
    );
    const initialEdits: Record<number, GroupEdit> = {};
    for (const c of initialClusters.clusters) {
      initialEdits[c.id] = createDefaultGroupEdit(c);
    }
    const emptyProtect = new Uint8Array(imageData.width * imageData.height);
    const dataUrl = imageDataToDataUrl(imageData);

    setOriginalSkin(imageData);
    setOriginalDataUrl(dataUrl);
    setFileName(name);
    setSensitivity(initialSensitivity);
    setEdits(initialEdits);
    setProtectMask(emptyProtect);
    setExpandedGroupId(initialClusters.clusters[0]?.id ?? null);
    setHoveredClusterId(null);
    setShowOriginal(false);
    setModelType('auto-detect');

    const initialSnap: SkinEditorSnapshot = {
      sensitivity: initialSensitivity,
      edits: initialEdits,
      protectMask: emptyProtect,
    };
    setHistory([cloneSnapshot(initialSnap)]);
    setHistoryIdx(0);
  }, []);

  const handleCloseSkin = useCallback(() => {
    clearPersistedSkinState();
    setOriginalSkin(null);
    setOriginalDataUrl('');
    setEdits({});
    setHistory([]);
    setHistoryIdx(-1);
    setHoveredClusterId(null);
    setShowOriginal(false);
  }, []);

  // Re-render offscreen 64x64/64x32 skin canvas whenever pixels, edits, hover highlight, or compare toggle change
  useEffect(() => {
    if (!originalSkin) return;
    if (!offscreenRef.current) {
      offscreenRef.current = document.createElement('canvas');
    }
    const canvas = offscreenRef.current;
    canvas.width = originalSkin.width;
    canvas.height = originalSkin.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rgba = showOriginal
      ? originalSkin.data
      : renderRecoloredSkin(
          originalSkin.data,
          originalSkin.width,
          originalSkin.height,
          pixelClusterMap,
          clusters,
          edits,
          protectMask,
          hoveredClusterId,
        );

    const outImg = new ImageData(new Uint8ClampedArray(rgba), originalSkin.width, originalSkin.height);
    ctx.putImageData(outImg, 0, 0);
    setRenderVersion((v) => v + 1);
  }, [originalSkin, pixelClusterMap, clusters, edits, protectMask, hoveredClusterId, showOriginal]);

  const handleUndo = useCallback(() => {
    if (historyIdx <= 0) return;
    const prevIdx = historyIdx - 1;
    const snap = history[prevIdx];
    if (!snap) return;
    setHistoryIdx(prevIdx);
    setSensitivity(snap.sensitivity);
    setEdits(cloneEdits(snap.edits));
    setProtectMask(new Uint8Array(snap.protectMask));
  }, [history, historyIdx]);

  const handleRedo = useCallback(() => {
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    const snap = history[nextIdx];
    if (!snap) return;
    setHistoryIdx(nextIdx);
    setSensitivity(snap.sensitivity);
    setEdits(cloneEdits(snap.edits));
    setProtectMask(new Uint8Array(snap.protectMask));
  }, [history, historyIdx]);

  // Keyboard shortcuts for Undo / Redo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!originalSkin) return;
      const meta = e.metaKey || e.ctrlKey;
      if (!meta) return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [originalSkin, handleUndo, handleRedo]);

  const handleChangeSensitivity = (nextSens: number) => {
    if (!originalSkin) return;
    setSensitivity(nextSens);
    const reclustered = clusterSkinColors(
      originalSkin.data,
      originalSkin.width,
      originalSkin.height,
      nextSens,
    );
    const freshEdits: Record<number, GroupEdit> = {};
    for (const c of reclustered.clusters) {
      freshEdits[c.id] = createDefaultGroupEdit(c);
    }
    setEdits(freshEdits);
    setExpandedGroupId(reclustered.clusters[0]?.id ?? null);
    pushSnapshot({ sensitivity: nextSens, edits: freshEdits, protectMask });
  };

  const handleChangeGroupEdit = (clusterId: number, nextEdit: GroupEdit, recordHistory = false) => {
    const nextEdits = { ...edits, [clusterId]: nextEdit };
    setEdits(nextEdits);
    if (recordHistory) {
      pushSnapshot({ sensitivity, edits: nextEdits, protectMask });
    }
  };

  const handleCommitCurrentState = () => {
    pushSnapshot({ sensitivity, edits, protectMask });
  };

  const handleResetGroup = (clusterId: number) => {
    const cluster = clusters[clusterId];
    if (!cluster) return;
    const nextEdits = { ...edits, [clusterId]: createDefaultGroupEdit(cluster) };
    setEdits(nextEdits);
    pushSnapshot({ sensitivity, edits: nextEdits, protectMask });
  };

  const handleResetAll = () => {
    if (!originalSkin) return;
    const freshEdits: Record<number, GroupEdit> = {};
    for (const c of clusters) {
      freshEdits[c.id] = createDefaultGroupEdit(c);
    }
    const emptyProtect = new Uint8Array(originalSkin.width * originalSkin.height);
    setEdits(freshEdits);
    setProtectMask(emptyProtect);
    setShowOriginal(false);
    pushSnapshot({ sensitivity, edits: freshEdits, protectMask: emptyProtect });
  };

  const handlePaintProtect = (indices: number[], protect: boolean) => {
    setProtectMask((prev) => {
      let changed = false;
      const val = protect ? 1 : 0;
      for (const idx of indices) {
        if (prev[idx] !== val) {
          changed = true;
          break;
        }
      }
      if (!changed) return prev;
      const next = new Uint8Array(prev);
      for (const idx of indices) next[idx] = val;
      return next;
    });
  };

  const handleClearProtect = () => {
    if (!originalSkin) return;
    const empty = new Uint8Array(originalSkin.width * originalSkin.height);
    setProtectMask(empty);
    pushSnapshot({ sensitivity, edits, protectMask: empty });
  };

  const handlePickCluster = (clusterId: number) => {
    setExpandedGroupId(clusterId);
    const el = document.getElementById(`skin-group-${clusterId}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleDownloadPng = () => {
    if (!originalSkin) return;
    const cleanRgba = renderRecoloredSkin(
      originalSkin.data,
      originalSkin.width,
      originalSkin.height,
      pixelClusterMap,
      clusters,
      edits,
      protectMask,
      null,
    );
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = originalSkin.width;
    exportCanvas.height = originalSkin.height;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(cleanRgba), originalSkin.width, originalSkin.height),
      0,
      0,
    );

    const base = fileName.replace(/\.png$/i, '');
    const link = document.createElement('a');
    link.download = `${base}-recolored.png`;
    link.href = exportCanvas.toDataURL('image/png');
    link.click();
  };

  const handleQuickUploadFile = (file: File) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if ((img.width === 64 && img.height === 64) || (img.width === 64 && img.height === 32)) {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0);
        handleSkinLoaded(ctx.getImageData(0, 0, img.width, img.height), file.name);
      }
    };
    img.src = url;
  };

  if (isHydrating) {
    return <section className="mx-auto w-full max-w-[1680px] px-4 py-12 sm:px-6 2xl:px-8" />;
  }

  return (
    <section className="mx-auto w-full max-w-[1680px] px-4 py-5 sm:px-6 2xl:px-8">
      {!originalSkin ? (
        <SkinUploadZone onSkinLoaded={handleSkinLoaded} />
      ) : (
        <>
          {/* Editor Toolbar */}
          <div
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {/* View Mode + Grouping Sensitivity */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => quickUploadRef.current?.click()}
                  className="flex cursor-pointer items-center gap-1.5 rounded-l-lg border border-r-0 px-2.5 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>New Skin</span>
                </button>
                <button
                  type="button"
                  onClick={handleCloseSkin}
                  title="Close saved skin"
                  aria-label="Close saved skin"
                  className="flex cursor-pointer items-center justify-center rounded-r-lg border px-2 py-1.5 text-xs transition-colors hover:text-rose-400"
                  style={{
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <input
                ref={quickUploadRef}
                type="file"
                accept="image/png,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleQuickUploadFile(f);
                  e.target.value = '';
                }}
              />

              <div
                className="flex items-center rounded-lg p-0.5 text-xs font-semibold"
                style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
              >
                {(
                  [
                    ['split', 'Split'],
                    ['3d', '3D'],
                    ['2d', '2D'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className="cursor-pointer rounded-md px-2.5 py-1 transition-colors"
                    style={
                      viewMode === mode
                        ? { backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }
                        : { color: 'var(--text-muted)' }
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Grouping
                </span>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={sensitivity}
                  onChange={(e) => handleChangeSensitivity(Number(e.target.value))}
                  aria-label="Color grouping sensitivity"
                  className="h-1.5 w-24 cursor-pointer accent-emerald-500"
                />
                <span
                  className="font-mono-key w-4 text-center text-xs font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {sensitivity}
                </span>
              </div>
            </div>

            {/* Undo / Redo / Before-After / Reset / Download */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={historyIdx <= 0}
                onClick={handleUndo}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
                className="flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-35"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Undo</span>
              </button>

              <button
                type="button"
                disabled={historyIdx >= history.length - 1}
                onClick={handleRedo}
                title="Redo (Ctrl+Shift+Z)"
                aria-label="Redo"
                className="flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-35"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Redo2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Redo</span>
              </button>

              <button
                type="button"
                aria-pressed={showOriginal}
                onClick={() => setShowOriginal((s) => !s)}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors"
                style={
                  showOriginal
                    ? {
                        backgroundColor: 'rgba(250, 204, 21, 0.16)',
                        borderColor: '#eab308',
                        color: '#eab308',
                      }
                    : {
                        backgroundColor: 'var(--bg-surface-subtle)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }
                }
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{showOriginal ? 'Original' : 'Compare'}</span>
              </button>

              <button
                type="button"
                onClick={handleResetAll}
                className="flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPng}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download PNG</span>
              </button>
            </div>
          </div>

          {/* Main Workspace Grid */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px] xl:grid-cols-[1fr_380px] 2xl:grid-cols-[1fr_430px]">
            {/* Left Stage: 3D Viewer & 2D Interactive Canvas */}
            <div
              className={`grid gap-4 ${
                viewMode === 'split' ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {(viewMode === 'split' || viewMode === '3d') && (
                <SkinViewer3D
                  skinCanvas={offscreenRef.current}
                  renderVersion={renderVersion}
                  theme={theme}
                  modelType={modelType}
                  showOuterLayer={showOuterLayer}
                  onChangeModelType={setModelType}
                  onToggleOuterLayer={() => setShowOuterLayer((o) => !o)}
                />
              )}

              {(viewMode === 'split' || viewMode === '2d') && (
                <SkinCanvas2D
                  skinCanvas={offscreenRef.current}
                  width={originalSkin.width}
                  height={originalSkin.height}
                  renderVersion={renderVersion}
                  pixelClusterMap={pixelClusterMap}
                  clusters={clusters}
                  protectMask={protectMask}
                  protectedCount={protectedCount}
                  tool={canvas2DTool}
                  brushSize={brushSize}
                  onChangeTool={setCanvas2DTool}
                  onChangeBrushSize={setBrushSize}
                  onPickCluster={handlePickCluster}
                  onPaintProtect={handlePaintProtect}
                  onFinishStroke={handleCommitCurrentState}
                  onClearProtect={handleClearProtect}
                />
              )}
            </div>

            {/* Right Sidebar: Detected Color Groups */}
            <aside className="flex flex-col">
              <div className="mb-2 flex items-center justify-between px-1">
                <div className="text-xs font-bold tracking-wide">Colors ({clusters.length})</div>
                {editedCount > 0 && (
                  <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                    {editedCount} edited
                  </span>
                )}
              </div>

              <div className="max-h-[620px] space-y-2 overflow-y-auto pr-1 xl:max-h-[720px] 2xl:max-h-[840px]">
                {clusters.map((cluster) => {
                  const edit = edits[cluster.id] ?? createDefaultGroupEdit(cluster);
                  return (
                    <ColorGroupCard
                      key={cluster.id}
                      cluster={cluster}
                      edit={edit}
                      isExpanded={expandedGroupId === cluster.id}
                      onToggleExpand={() =>
                        setExpandedGroupId((prev) => (prev === cluster.id ? null : cluster.id))
                      }
                      onHover={setHoveredClusterId}
                      onChangeEdit={(next, record) =>
                        handleChangeGroupEdit(cluster.id, next, record)
                      }
                      onCommitEdit={handleCommitCurrentState}
                      onReset={() => handleResetGroup(cluster.id)}
                    />
                  );
                })}
              </div>
            </aside>
          </div>
        </>
      )}
    </section>
  );
}
