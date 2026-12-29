import { GripVertical } from 'lucide-react';
import { HotbarSlot } from './HotbarSlot';
import { ITEMS } from './items';
import type {
  FingerId,
  ItemCategory,
  KitDefinition,
  KitLayout,
  KitRowInstance,
  SlotConflict,
  SlotRef,
} from './types';

interface KitRowProps {
  row: KitRowInstance;
  kit: KitDefinition;
  layout: KitLayout;
  showOffhand: boolean;
  slotFingers: (FingerId | null)[];
  offhandFinger: FingerId | null;
  showFingerColors: boolean;
  hotbarConflicts: SlotConflict[][];
  offhandConflicts: SlotConflict[];
  violatedRuleCount: number;
  isPaintMode: boolean;
  isRowDragging: boolean;
  rowDropPosition: 'before' | 'after' | null;
  selectedSlot: SlotRef | null;
  dropTarget: SlotRef | null;
  activeHighlightCategory: ItemCategory | null;
  onSelectSlot: (ref: SlotRef) => void;
  onPaintColumn: (colTarget: number | 'offhand') => void;
  onDragStartSlot: (ref: SlotRef, category: ItemCategory | null) => void;
  onDragOverSlot: (ref: SlotRef) => void;
  onDragLeaveSlot: (ref: SlotRef) => void;
  onDropSlot: (ref: SlotRef) => void;
  onDragEndSlot: () => void;
  onDragStartRow: (rowId: string) => void;
  onDragOverRow: (rowId: string, position: 'before' | 'after') => void;
  onDropRow: (rowId: string, position: 'before' | 'after') => void;
  onDragEndRow: () => void;
  onOpenContextMenu: (e: React.MouseEvent, rowId: string) => void;
  onOpenRulesModal: (baseKitId: string) => void;
  onHoverItem: (category: ItemCategory | null, colIndex: number | null) => void;
}

function isSameSlot(a: SlotRef | null, b: SlotRef): boolean {
  return Boolean(a && a.rowId === b.rowId && a.slotType === b.slotType && a.index === b.index);
}

export function KitRow({
  row,
  kit,
  layout,
  showOffhand,
  slotFingers,
  offhandFinger,
  showFingerColors,
  hotbarConflicts,
  offhandConflicts,
  violatedRuleCount,
  isPaintMode,
  isRowDragging,
  rowDropPosition,
  selectedSlot,
  dropTarget,
  activeHighlightCategory,
  onSelectSlot,
  onPaintColumn,
  onDragStartSlot,
  onDragOverSlot,
  onDragLeaveSlot,
  onDropSlot,
  onDragEndSlot,
  onDragStartRow,
  onDragOverRow,
  onDropRow,
  onDragEndRow,
  onOpenContextMenu,
  onOpenRulesModal,
  onHoverItem,
}: KitRowProps) {
  const iconItem = ITEMS[kit.iconItemId];
  const displayName = row.label ?? kit.name;
  const gridClass = showOffhand ? 'keybind-grid-10' : 'keybind-grid-9';

  const getDropPosition = (e: React.DragEvent<HTMLDivElement>): 'before' | 'after' => {
    const rect = e.currentTarget.getBoundingClientRect();
    return e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
  };

  const renderSlot = (slotType: 'hotbar' | 'offhand', index: number, itemId: string | null) => {
    const slotRef: SlotRef = { rowId: row.rowId, slotType, index };
    const item = itemId ? ITEMS[itemId] : null;
    const matchesHighlight = Boolean(
      activeHighlightCategory && item && item.category === activeHighlightCategory,
    );
    const isDimmed = Boolean(activeHighlightCategory && !matchesHighlight);
    const fingerId = showFingerColors
      ? slotType === 'offhand'
        ? offhandFinger
        : slotFingers[index]
      : null;
    const conflicts = slotType === 'offhand' ? offhandConflicts : hotbarConflicts[index];

    return (
      <HotbarSlot
        key={`${slotType}-${index}`}
        slotRef={slotRef}
        itemId={itemId}
        fingerId={fingerId}
        conflicts={conflicts}
        isPaintMode={isPaintMode}
        isSelected={isSameSlot(selectedSlot, slotRef)}
        isDropTarget={isSameSlot(dropTarget, slotRef)}
        isAlignedHighlight={matchesHighlight}
        isDimmed={isDimmed}
        onSelect={onSelectSlot}
        onPaintColumn={onPaintColumn}
        onDragStart={onDragStartSlot}
        onDragOver={onDragOverSlot}
        onDragLeave={onDragLeaveSlot}
        onDrop={onDropSlot}
        onDragEnd={onDragEndSlot}
        onHoverItem={onHoverItem}
      />
    );
  };

  return (
    <div
      data-kit-row={row.rowId}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('application/x-craftlab-row')) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        onDragOverRow(row.rowId, getDropPosition(e));
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('application/x-craftlab-row')) return;
        e.preventDefault();
        onDropRow(row.rowId, getDropPosition(e));
      }}
      className={`group/row relative ${gridClass} rounded-xl border px-3 py-2 transition-all ${
        isRowDragging ? 'opacity-40' : ''
      }`}
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        boxShadow:
          rowDropPosition === 'before'
            ? '0 -3px 0 var(--accent)'
            : rowDropPosition === 'after'
              ? '0 3px 0 var(--accent)'
              : undefined,
      }}
    >
      {/* Left Drag Handle + Kit Label (Right-click for Hide / Duplicate / Same-Finger Conflicts) */}
      <div
        onContextMenu={(e) => onOpenContextMenu(e, row.rowId)}
        className="flex min-w-0 items-center justify-between gap-1.5 pr-1"
      >
        <div className="flex min-w-0 items-center gap-2">
          {/* Tactile Drag Handle — Drag to reorder, Right-click for menu */}
          <div
            role="button"
            tabIndex={0}
            draggable
            aria-label={`Reorder or right-click ${displayName}`}
            title="Drag to reorder · Right-click for kit menu"
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('application/x-craftlab-row', row.rowId);
              onDragStartRow(row.rowId);
            }}
            onDragEnd={onDragEndRow}
            onContextMenu={(e) => onOpenContextMenu(e, row.rowId)}
            className="flex h-9 w-6 shrink-0 cursor-grab items-center justify-center rounded-md transition-colors hover:bg-black/10 active:cursor-grabbing dark:hover:bg-white/10"
            style={{ color: 'var(--text-muted)' }}
          >
            <GripVertical className="h-4 w-4" />
          </div>

          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
            style={{
              backgroundColor: `color-mix(in srgb, ${kit.accent} 14%, var(--bg-surface-subtle))`,
              borderColor: `color-mix(in srgb, ${kit.accent} 38%, transparent)`,
            }}
          >
            {iconItem && (
              <img src={iconItem.texture} alt={displayName} className="pixelated h-6 w-6" />
            )}
          </div>

          <div className="min-w-0">
            <div className="truncate text-sm font-bold leading-tight">{displayName}</div>
          </div>
        </div>

        {/* Clickable active Same-Finger Conflict count pill */}
        {violatedRuleCount > 0 && (
          <button
            type="button"
            onClick={() => onOpenRulesModal(row.baseKitId)}
            title={`${violatedRuleCount} same-finger conflict${violatedRuleCount > 1 ? 's' : ''} — click to edit rules`}
            className="shrink-0 cursor-pointer rounded-md border px-1.5 py-0.5 text-[10px] font-bold transition-transform hover:scale-105"
            style={{
              backgroundColor: 'rgba(239, 68, 68, 0.16)',
              borderColor: 'rgba(239, 68, 68, 0.55)',
              color: '#f87171',
            }}
          >
            {violatedRuleCount} ✕
          </button>
        )}
      </div>

      {/* 9-Slot Authentic Minecraft Hotbar */}
      <div className="mc-hotbar-frame inline-grid grid-cols-9 gap-[2px] rounded-[4px]">
        {layout.hotbar.map((itemId, idx) => renderSlot('hotbar', idx, itemId))}
      </div>

      {/* Optional 10th Offhand Slot */}
      {showOffhand && (
        <div className="mc-hotbar-frame inline-flex items-center justify-center rounded-[4px]">
          {renderSlot('offhand', 0, layout.offhand)}
        </div>
      )}
    </div>
  );
}
