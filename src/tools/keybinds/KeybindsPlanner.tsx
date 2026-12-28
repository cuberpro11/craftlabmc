import { useCallback, useEffect, useMemo, useState } from 'react';
import { FingerBar, type PaintFingerMode } from './FingerBar';
import { guessFingerForKeybind } from './fingers';
import { DEFAULT_KEYBINDS, DEFAULT_OFFHAND_KEYBIND, KITS_BY_ID } from './kits';
import { KeybindsRow } from './KeybindsRow';
import { KitRow } from './KitRow';
import { PlannerToolbar } from './PlannerToolbar';
import { exportKeybindsPng } from './exportPng';
import {
  createDefaultKitLayout,
  loadKeybindsState,
  saveKeybindsState,
  swapKitSlots,
} from './storage';
import type { FingerId, ItemCategory, KeybindsState, SlotRef, ThemeMode } from './types';

interface KeybindsPlannerProps {
  theme: ThemeMode;
}

export function KeybindsPlanner({ theme }: KeybindsPlannerProps) {
  const [state, setState] = useState<KeybindsState>(() => loadKeybindsState());
  const [selectedSlot, setSelectedSlot] = useState<SlotRef | null>(null);
  const [dragSource, setDragSource] = useState<SlotRef | null>(null);
  const [dragCategory, setDragCategory] = useState<ItemCategory | null>(null);
  const [dropTarget, setDropTarget] = useState<SlotRef | null>(null);
  const [hoveredCategory, setHoveredCategory] = useState<ItemCategory | null>(null);
  const [hoveredColIndex, setHoveredColIndex] = useState<number | null>(null);
  const [pinnedCategory, setPinnedCategory] = useState<ItemCategory | null>(null);
  const [activePaint, setActivePaint] = useState<PaintFingerMode>(null);
  const [exporting, setExporting] = useState(false);

  // Auto-save state to localStorage on every change
  useEffect(() => {
    saveKeybindsState(state);
  }, [state]);

  // Esc clears slot selection & paint mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedSlot(null);
        setActivePaint(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const hiddenSet = useMemo(() => new Set(state.hiddenKitIds), [state.hiddenKitIds]);
  const visibleKitIds = useMemo(
    () => state.kitOrder.filter((id) => !hiddenSet.has(id) && Boolean(KITS_BY_ID[id])),
    [state.kitOrder, hiddenSet],
  );

  const hasAnyFinger = useMemo(
    () => state.slotFingers.some(Boolean) || Boolean(state.offhandFinger),
    [state.slotFingers, state.offhandFinger],
  );

  // Priority for alignment highlighting: dragging > pinned chip > hovered item (disabled during paint mode for clarity)
  const activeHighlightCategory = activePaint
    ? null
    : (dragCategory ?? pinnedCategory ?? hoveredCategory);

  const performSwap = useCallback((from: SlotRef, to: SlotRef) => {
    if (from.kitId !== to.kitId) return;
    setState((prev) => {
      const currentLayout = prev.layouts[from.kitId];
      if (!currentLayout) return prev;
      const updated = swapKitSlots(currentLayout, from, to);
      if (updated === currentLayout) return prev;
      return {
        ...prev,
        layouts: {
          ...prev.layouts,
          [from.kitId]: updated,
        },
      };
    });
  }, []);

  const handleSelectSlot = useCallback(
    (clicked: SlotRef) => {
      if (!selectedSlot) {
        setSelectedSlot(clicked);
        return;
      }
      if (
        selectedSlot.kitId === clicked.kitId &&
        selectedSlot.slotType === clicked.slotType &&
        selectedSlot.index === clicked.index
      ) {
        setSelectedSlot(null);
        return;
      }
      if (selectedSlot.kitId === clicked.kitId) {
        performSwap(selectedSlot, clicked);
        setSelectedSlot(null);
        return;
      }
      setSelectedSlot(clicked);
    },
    [selectedSlot, performSwap],
  );

  const handleSetColumnFinger = useCallback(
    (target: number | 'offhand', finger: FingerId | null) => {
      setState((prev) => {
        if (target === 'offhand') {
          return { ...prev, offhandFinger: finger, showFingerColors: true };
        }
        const nextFingers = [...prev.slotFingers];
        nextFingers[target] = finger;
        return { ...prev, slotFingers: nextFingers, showFingerColors: true };
      });
    },
    [],
  );

  const handlePaintColumn = useCallback(
    (target: number | 'offhand') => {
      if (!activePaint) return;
      const nextFinger: FingerId | null = activePaint === 'clear' ? null : activePaint;
      handleSetColumnFinger(target, nextFinger);
    },
    [activePaint, handleSetColumnFinger],
  );

  const handleAutoAssignFingers = useCallback(() => {
    setState((prev) => ({
      ...prev,
      slotFingers: prev.keybinds.map((k) => guessFingerForKeybind(k)),
      offhandFinger: guessFingerForKeybind(prev.offhandKeybind),
      showFingerColors: true,
    }));
  }, []);

  const handleClearFingers = useCallback(() => {
    setActivePaint(null);
    setState((prev) => ({
      ...prev,
      slotFingers: Array<FingerId | null>(9).fill(null),
      offhandFinger: null,
    }));
  }, []);

  const handleDragStart = useCallback((ref: SlotRef, category: ItemCategory | null) => {
    setSelectedSlot(null);
    setDragSource(ref);
    setDragCategory(category);
  }, []);

  const handleDragOver = useCallback(
    (ref: SlotRef) => {
      if (dragSource && dragSource.kitId === ref.kitId) {
        setDropTarget(ref);
      }
    },
    [dragSource],
  );

  const handleDragLeave = useCallback((ref: SlotRef) => {
    setDropTarget((prev) =>
      prev &&
      prev.kitId === ref.kitId &&
      prev.slotType === ref.slotType &&
      prev.index === ref.index
        ? null
        : prev,
    );
  }, []);

  const handleDrop = useCallback(
    (target: SlotRef) => {
      if (dragSource && dragSource.kitId === target.kitId) {
        performSwap(dragSource, target);
      }
      setDragSource(null);
      setDragCategory(null);
      setDropTarget(null);
    },
    [dragSource, performSwap],
  );

  const handleDragEnd = useCallback(() => {
    setDragSource(null);
    setDragCategory(null);
    setDropTarget(null);
  }, []);

  const handleHoverItem = useCallback((cat: ItemCategory | null, colIdx: number | null) => {
    setHoveredCategory(cat);
    setHoveredColIndex(colIdx);
  }, []);

  const handleChangeKeybind = useCallback((index: number | 'offhand', value: string) => {
    setState((prev) => {
      if (index === 'offhand') {
        return { ...prev, offhandKeybind: value };
      }
      const nextKeys = [...prev.keybinds];
      nextKeys[index] = value;
      return { ...prev, keybinds: nextKeys };
    });
  }, []);

  const handleResetKeybinds = useCallback(() => {
    setState((prev) => ({
      ...prev,
      keybinds: [...DEFAULT_KEYBINDS],
      offhandKeybind: DEFAULT_OFFHAND_KEYBIND,
    }));
  }, []);

  const handleToggleKitVisibility = useCallback((kitId: string) => {
    setState((prev) => {
      const exists = prev.hiddenKitIds.includes(kitId);
      return {
        ...prev,
        hiddenKitIds: exists
          ? prev.hiddenKitIds.filter((id) => id !== kitId)
          : [...prev.hiddenKitIds, kitId],
      };
    });
  }, []);

  const handleShowAllKits = useCallback(() => {
    setState((prev) => ({ ...prev, hiddenKitIds: [] }));
  }, []);

  const handleMoveKit = useCallback((kitId: string, direction: -1 | 1) => {
    setState((prev) => {
      const idx = prev.kitOrder.indexOf(kitId);
      const swapIdx = idx + direction;
      if (idx < 0 || swapIdx < 0 || swapIdx >= prev.kitOrder.length) return prev;
      const nextOrder = [...prev.kitOrder];
      [nextOrder[idx], nextOrder[swapIdx]] = [nextOrder[swapIdx], nextOrder[idx]];
      return { ...prev, kitOrder: nextOrder };
    });
  }, []);

  const handleResetKit = useCallback((kitId: string) => {
    setState((prev) => ({
      ...prev,
      layouts: {
        ...prev.layouts,
        [kitId]: createDefaultKitLayout(kitId),
      },
    }));
  }, []);

  const handleResetAllLayouts = useCallback(() => {
    setState((prev) => {
      const nextLayouts = { ...prev.layouts };
      for (const kitId of Object.keys(nextLayouts)) {
        nextLayouts[kitId] = createDefaultKitLayout(kitId);
      }
      return { ...prev, layouts: nextLayouts };
    });
  }, []);

  const handleExportPng = useCallback(async () => {
    setExporting(true);
    try {
      await exportKeybindsPng({
        state,
        visibleKitIds,
        theme,
      });
    } finally {
      setExporting(false);
    }
  }, [state, visibleKitIds, theme]);

  return (
    <section className="mx-auto w-full max-w-[1680px] px-4 py-5 sm:px-6 2xl:px-8">
      <div className={`mx-auto max-w-full ${state.showOffhand ? 'kb-wrap-10' : 'kb-wrap-9'}`}>
        {/* Streamlined Top Toolbar */}
        <PlannerToolbar
          kitOrder={state.kitOrder}
          hiddenKitIds={state.hiddenKitIds}
          showOffhand={state.showOffhand}
          pinnedCategory={pinnedCategory}
          exporting={exporting}
          onToggleKitVisibility={handleToggleKitVisibility}
          onShowAllKits={handleShowAllKits}
          onMoveKit={handleMoveKit}
          onToggleOffhand={() => setState((prev) => ({ ...prev, showOffhand: !prev.showOffhand }))}
          onTogglePinnedCategory={setPinnedCategory}
          onResetAllLayouts={handleResetAllLayouts}
          onResetKeybinds={handleResetKeybinds}
          onClearFingers={handleClearFingers}
          onExportPng={handleExportPng}
        />

        {/* Finger Color-Coding Bar */}
        <FingerBar
          activePaint={activePaint}
          showFingerColors={state.showFingerColors}
          hasAnyFinger={hasAnyFinger}
          onSelectPaint={(mode) => {
            setSelectedSlot(null);
            setActivePaint(mode);
          }}
          onAutoAssign={handleAutoAssignFingers}
          onToggleShowColors={() =>
            setState((prev) => ({ ...prev, showFingerColors: !prev.showFingerColors }))
          }
        />

        {/* Horizontally Scrollable Table Container on narrow screens; visible overflow on desktop so sticky Keybinds row pins to viewport bottom */}
        <div className="overflow-x-auto pb-4 lg:overflow-x-visible">
          <div className={state.showOffhand ? 'kb-wrap-10' : 'kb-wrap-9'}>
          {/* Kit Rows */}
          {visibleKitIds.length === 0 ? (
            <div
              className="rounded-xl border py-12 text-center"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                All kits are currently hidden.
              </p>
              <button
                type="button"
                onClick={handleShowAllKits}
                className="mt-3 cursor-pointer rounded-lg px-4 py-1.5 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Show All 10 Kits
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {visibleKitIds.map((kitId, idx) => {
                const kit = KITS_BY_ID[kitId];
                const layout = state.layouts[kitId];
                if (!kit || !layout) return null;
                return (
                  <KitRow
                    key={kitId}
                    kit={kit}
                    layout={layout}
                    showOffhand={state.showOffhand}
                    slotFingers={state.slotFingers}
                    offhandFinger={state.offhandFinger}
                    showFingerColors={state.showFingerColors}
                    isPaintMode={activePaint !== null}
                    canMoveUp={idx > 0}
                    canMoveDown={idx < visibleKitIds.length - 1}
                    selectedSlot={selectedSlot}
                    dropTarget={dropTarget}
                    activeHighlightCategory={activeHighlightCategory}
                    onSelectSlot={handleSelectSlot}
                    onPaintColumn={handlePaintColumn}
                    onDragStart={handleDragStart}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onDragEnd={handleDragEnd}
                    onHoverItem={handleHoverItem}
                    onMoveKit={handleMoveKit}
                    onHideKit={handleToggleKitVisibility}
                    onResetKit={handleResetKit}
                  />
                );
              })}
            </div>
          )}

          {/* Sticky Bottom Keybinds Row */}
          <KeybindsRow
            keybinds={state.keybinds}
            offhandKeybind={state.offhandKeybind}
            showOffhand={state.showOffhand}
            slotFingers={state.slotFingers}
            offhandFinger={state.offhandFinger}
            showFingerColors={state.showFingerColors}
            isPaintMode={activePaint !== null}
            hoveredColIndex={hoveredColIndex}
            onChangeKeybind={handleChangeKeybind}
            onSetColumnFinger={handleSetColumnFinger}
            onPaintColumn={handlePaintColumn}
          />
          </div>
        </div>
      </div>
    </section>
  );
}
