import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye } from 'lucide-react';
import { evaluateRowConflicts } from './conflicts';
import { guessFingerForKeybind } from './fingers';
import { KitContextMenu } from './KitContextMenu';
import { DEFAULT_KEYBINDS, DEFAULT_OFFHAND_KEYBIND, KITS_BY_ID } from './kits';
import { KeybindsRow } from './KeybindsRow';
import { KitRow } from './KitRow';
import { PlannerToolbar, type PaintFingerMode } from './PlannerToolbar';
import { SameFingerRulesModal } from './SameFingerRulesModal';
import { exportKeybindsPng } from './exportPng';
import {
  createDefaultKitLayout,
  createDuplicateRow,
  loadKeybindsState,
  reorderKitRows,
  saveKeybindsState,
  swapKitSlots,
} from './storage';
import type {
  FingerId,
  ItemCategory,
  KeybindsState,
  SameFingerRule,
  SlotRef,
  ThemeMode,
} from './types';

interface KeybindsPlannerProps {
  theme: ThemeMode;
}

export function KeybindsPlanner({ theme }: KeybindsPlannerProps) {
  const [state, setState] = useState<KeybindsState>(() => loadKeybindsState());
  const [selectedSlot, setSelectedSlot] = useState<SlotRef | null>(null);
  const [dragSourceSlot, setDragSourceSlot] = useState<SlotRef | null>(null);
  const [dragCategory, setDragCategory] = useState<ItemCategory | null>(null);
  const [dropTargetSlot, setDropTargetSlot] = useState<SlotRef | null>(null);

  const [draggedRowId, setDraggedRowId] = useState<string | null>(null);
  const [rowDropTarget, setRowDropTarget] = useState<{
    rowId: string;
    position: 'before' | 'after';
  } | null>(null);

  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    rowId: string;
  } | null>(null);
  const [rulesModalKitId, setRulesModalKitId] = useState<string | null>(null);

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

  const hiddenSet = useMemo(() => new Set(state.hiddenRowIds), [state.hiddenRowIds]);
  const visibleRows = useMemo(
    () => state.kitRows.filter((row) => !hiddenSet.has(row.rowId) && Boolean(KITS_BY_ID[row.baseKitId])),
    [state.kitRows, hiddenSet],
  );

  const hasAnyFinger = useMemo(
    () => state.slotFingers.some(Boolean) || Boolean(state.offhandFinger),
    [state.slotFingers, state.offhandFinger],
  );

  // Priority for alignment highlighting: dragging > pinned chip > hovered item (disabled during paint mode)
  const activeHighlightCategory = activePaint
    ? null
    : (dragCategory ?? pinnedCategory ?? hoveredCategory);

  const performSwap = useCallback((from: SlotRef, to: SlotRef) => {
    if (from.rowId !== to.rowId) return;
    setState((prev) => {
      const currentLayout = prev.layouts[from.rowId];
      if (!currentLayout) return prev;
      const updated = swapKitSlots(currentLayout, from, to);
      if (updated === currentLayout) return prev;
      return {
        ...prev,
        layouts: {
          ...prev.layouts,
          [from.rowId]: updated,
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
        selectedSlot.rowId === clicked.rowId &&
        selectedSlot.slotType === clicked.slotType &&
        selectedSlot.index === clicked.index
      ) {
        setSelectedSlot(null);
        return;
      }
      if (selectedSlot.rowId === clicked.rowId) {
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

  // Slot Drag Handlers
  const handleDragStartSlot = useCallback((ref: SlotRef, category: ItemCategory | null) => {
    setSelectedSlot(null);
    setDraggedRowId(null);
    setRowDropTarget(null);
    setDragSourceSlot(ref);
    setDragCategory(category);
  }, []);

  const handleDragOverSlot = useCallback(
    (ref: SlotRef) => {
      if (dragSourceSlot && dragSourceSlot.rowId === ref.rowId) {
        setDropTargetSlot(ref);
      }
    },
    [dragSourceSlot],
  );

  const handleDragLeaveSlot = useCallback((ref: SlotRef) => {
    setDropTargetSlot((prev) =>
      prev &&
      prev.rowId === ref.rowId &&
      prev.slotType === ref.slotType &&
      prev.index === ref.index
        ? null
        : prev,
    );
  }, []);

  const handleDropSlot = useCallback(
    (target: SlotRef) => {
      if (dragSourceSlot && dragSourceSlot.rowId === target.rowId) {
        performSwap(dragSourceSlot, target);
      }
      setDragSourceSlot(null);
      setDragCategory(null);
      setDropTargetSlot(null);
    },
    [dragSourceSlot, performSwap],
  );

  const handleDragEndSlot = useCallback(() => {
    setDragSourceSlot(null);
    setDragCategory(null);
    setDropTargetSlot(null);
  }, []);

  // Kit Row Drag Handlers
  const handleDragStartRow = useCallback((rowId: string) => {
    setSelectedSlot(null);
    setContextMenu(null);
    setDragSourceSlot(null);
    setDragCategory(null);
    setDropTargetSlot(null);
    setDraggedRowId(rowId);
  }, []);

  const handleDragOverRow = useCallback(
    (targetRowId: string, position: 'before' | 'after') => {
      if (!draggedRowId || draggedRowId === targetRowId) {
        setRowDropTarget(null);
        return;
      }
      setRowDropTarget({ rowId: targetRowId, position });
    },
    [draggedRowId],
  );

  const handleDropRow = useCallback(
    (targetRowId: string, position: 'before' | 'after') => {
      if (draggedRowId && draggedRowId !== targetRowId) {
        setState((prev) => ({
          ...prev,
          kitRows: reorderKitRows(prev.kitRows, draggedRowId, targetRowId, position),
        }));
      }
      setDraggedRowId(null);
      setRowDropTarget(null);
    },
    [draggedRowId],
  );

  const handleDragEndRow = useCallback(() => {
    setDraggedRowId(null);
    setRowDropTarget(null);
  }, []);

  // Context Menu & Kit Management Handlers
  const handleOpenContextMenu = useCallback((e: React.MouseEvent, rowId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, rowId });
  }, []);

  const handleDuplicateRow = useCallback((rowId: string) => {
    setState((prev) => createDuplicateRow(prev, rowId));
  }, []);

  const handleDeleteDuplicate = useCallback((rowId: string) => {
    setState((prev) => {
      const target = prev.kitRows.find((r) => r.rowId === rowId);
      if (!target || !target.isDuplicate) return prev;
      const nextLayouts = { ...prev.layouts };
      delete nextLayouts[rowId];
      return {
        ...prev,
        kitRows: prev.kitRows.filter((r) => r.rowId !== rowId),
        hiddenRowIds: prev.hiddenRowIds.filter((id) => id !== rowId),
        layouts: nextLayouts,
      };
    });
  }, []);

  const handleToggleRowVisibility = useCallback((rowId: string) => {
    setState((prev) => {
      const exists = prev.hiddenRowIds.includes(rowId);
      return {
        ...prev,
        hiddenRowIds: exists
          ? prev.hiddenRowIds.filter((id) => id !== rowId)
          : [...prev.hiddenRowIds, rowId],
      };
    });
  }, []);

  const handleShowAllRows = useCallback(() => {
    setState((prev) => ({ ...prev, hiddenRowIds: [] }));
  }, []);

  const handleResetRow = useCallback((rowId: string) => {
    setState((prev) => {
      const row = prev.kitRows.find((r) => r.rowId === rowId);
      if (!row) return prev;
      return {
        ...prev,
        layouts: {
          ...prev.layouts,
          [rowId]: createDefaultKitLayout(row.baseKitId),
        },
      };
    });
  }, []);

  const handleResetAllLayouts = useCallback(() => {
    setState((prev) => {
      const nextLayouts: typeof prev.layouts = {};
      for (const row of prev.kitRows) {
        nextLayouts[row.rowId] = createDefaultKitLayout(row.baseKitId);
      }
      return { ...prev, layouts: nextLayouts };
    });
  }, []);

  const handleSaveRules = useCallback((baseKitId: string, nextRules: SameFingerRule[]) => {
    setState((prev) => ({
      ...prev,
      sameFingerRules: {
        ...prev.sameFingerRules,
        [baseKitId]: nextRules,
      },
    }));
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

  const handleExportPng = useCallback(async () => {
    setExporting(true);
    try {
      await exportKeybindsPng({
        state,
        visibleRows,
        theme,
      });
    } finally {
      setExporting(false);
    }
  }, [state, visibleRows, theme]);

  const contextMenuRow = contextMenu
    ? state.kitRows.find((r) => r.rowId === contextMenu.rowId) ?? null
    : null;

  return (
    <section className="mx-auto w-full max-w-[1680px] px-4 py-5 sm:px-6 2xl:px-8">
      <div className={`mx-auto max-w-full ${state.showOffhand ? 'kb-wrap-10' : 'kb-wrap-9'}`}>
        {/* Unified Minimal Control Strip */}
        <PlannerToolbar
          visibleCount={visibleRows.length}
          hiddenCount={state.hiddenRowIds.length}
          showOffhand={state.showOffhand}
          pinnedCategory={pinnedCategory}
          activePaint={activePaint}
          showFingerColors={state.showFingerColors}
          hasAnyFinger={hasAnyFinger}
          exporting={exporting}
          onShowAllKits={handleShowAllRows}
          onToggleOffhand={() => setState((prev) => ({ ...prev, showOffhand: !prev.showOffhand }))}
          onTogglePinnedCategory={setPinnedCategory}
          onSelectPaint={(mode) => {
            setSelectedSlot(null);
            setActivePaint(mode);
          }}
          onAutoAssignFingers={handleAutoAssignFingers}
          onToggleShowFingerColors={() =>
            setState((prev) => ({ ...prev, showFingerColors: !prev.showFingerColors }))
          }
          onResetAllLayouts={handleResetAllLayouts}
          onResetKeybinds={handleResetKeybinds}
          onClearFingers={handleClearFingers}
          onExportPng={handleExportPng}
        />

        {/* Horizontally Scrollable Table Container on narrow screens; visible overflow on desktop so sticky Keybinds row pins to viewport bottom */}
        <div className="overflow-x-auto pb-4 lg:overflow-x-visible">
          <div className={state.showOffhand ? 'kb-wrap-10' : 'kb-wrap-9'}>
            {/* Kit Rows */}
            {visibleRows.length === 0 ? (
              <div
                className="rounded-xl border py-12 text-center"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                  All kits are hidden.
                </p>
                <button
                  type="button"
                  onClick={handleShowAllRows}
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Show All Kits</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {visibleRows.map((row) => {
                  const kit = KITS_BY_ID[row.baseKitId];
                  const layout = state.layouts[row.rowId];
                  if (!kit || !layout) return null;
                  const evalResult = evaluateRowConflicts(
                    layout,
                    state.sameFingerRules[row.baseKitId],
                    state.slotFingers,
                    state.offhandFinger,
                    state.showOffhand,
                  );

                  return (
                    <KitRow
                      key={row.rowId}
                      row={row}
                      kit={kit}
                      layout={layout}
                      showOffhand={state.showOffhand}
                      slotFingers={state.slotFingers}
                      offhandFinger={state.offhandFinger}
                      showFingerColors={state.showFingerColors}
                      hotbarConflicts={evalResult.hotbarConflicts}
                      offhandConflicts={evalResult.offhandConflicts}
                      violatedRuleCount={evalResult.violatedRuleIds.length}
                      isPaintMode={activePaint !== null}
                      isRowDragging={draggedRowId === row.rowId}
                      rowDropPosition={
                        rowDropTarget?.rowId === row.rowId ? rowDropTarget.position : null
                      }
                      selectedSlot={selectedSlot}
                      dropTarget={dropTargetSlot}
                      activeHighlightCategory={activeHighlightCategory}
                      onSelectSlot={handleSelectSlot}
                      onPaintColumn={handlePaintColumn}
                      onDragStartSlot={handleDragStartSlot}
                      onDragOverSlot={handleDragOverSlot}
                      onDragLeaveSlot={handleDragLeaveSlot}
                      onDropSlot={handleDropSlot}
                      onDragEndSlot={handleDragEndSlot}
                      onDragStartRow={handleDragStartRow}
                      onDragOverRow={handleDragOverRow}
                      onDropRow={handleDropRow}
                      onDragEndRow={handleDragEndRow}
                      onOpenContextMenu={handleOpenContextMenu}
                      onOpenRulesModal={setRulesModalKitId}
                      onHoverItem={handleHoverItem}
                    />
                  );
                })}
              </div>
            )}

            {/* Sticky Bottom Keybinds Row (Locked at bottom, never reorderable) */}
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

      {/* Right-Click Kit Context Menu */}
      {contextMenu && contextMenuRow && (
        <KitContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          targetRow={contextMenuRow}
          allRows={state.kitRows}
          hiddenRowIds={state.hiddenRowIds}
          ruleCount={(state.sameFingerRules[contextMenuRow.baseKitId] ?? []).length}
          onClose={() => setContextMenu(null)}
          onOpenRules={setRulesModalKitId}
          onDuplicate={handleDuplicateRow}
          onResetRow={handleResetRow}
          onToggleRowVisibility={handleToggleRowVisibility}
          onDeleteDuplicate={handleDeleteDuplicate}
          onShowAllRows={handleShowAllRows}
        />
      )}

      {/* Per-Kit Same-Finger Conflicts Modal */}
      {rulesModalKitId && (
        <SameFingerRulesModal
          baseKitId={rulesModalKitId}
          rules={state.sameFingerRules[rulesModalKitId] ?? []}
          onSaveRules={handleSaveRules}
          onClose={() => setRulesModalKitId(null)}
        />
      )}
    </section>
  );
}
