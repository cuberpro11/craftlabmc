import { ArrowDown, ArrowUp, EyeOff, RotateCcw } from 'lucide-react';
import { HotbarSlot } from './HotbarSlot';
import { ITEMS } from './items';
import type { ItemCategory, KitDefinition, KitLayout, SlotRef } from './types';

interface KitRowProps {
  kit: KitDefinition;
  layout: KitLayout;
  showOffhand: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  selectedSlot: SlotRef | null;
  dropTarget: SlotRef | null;
  activeHighlightCategory: ItemCategory | null;
  onSelectSlot: (ref: SlotRef) => void;
  onDragStart: (ref: SlotRef, category: ItemCategory | null) => void;
  onDragOver: (ref: SlotRef) => void;
  onDragLeave: (ref: SlotRef) => void;
  onDrop: (ref: SlotRef) => void;
  onDragEnd: () => void;
  onHoverItem: (category: ItemCategory | null, colIndex: number | null) => void;
  onMoveKit: (kitId: string, direction: -1 | 1) => void;
  onHideKit: (kitId: string) => void;
  onResetKit: (kitId: string) => void;
}

function isSameSlot(a: SlotRef | null, b: SlotRef): boolean {
  return Boolean(a && a.kitId === b.kitId && a.slotType === b.slotType && a.index === b.index);
}

export function KitRow({
  kit,
  layout,
  showOffhand,
  canMoveUp,
  canMoveDown,
  selectedSlot,
  dropTarget,
  activeHighlightCategory,
  onSelectSlot,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onHoverItem,
  onMoveKit,
  onHideKit,
  onResetKit,
}: KitRowProps) {
  const iconItem = ITEMS[kit.iconItemId];
  const gridClass = showOffhand ? 'keybind-grid-10' : 'keybind-grid-9';

  const renderSlot = (slotType: 'hotbar' | 'offhand', index: number, itemId: string | null) => {
    const slotRef: SlotRef = { kitId: kit.id, slotType, index };
    const item = itemId ? ITEMS[itemId] : null;
    const matchesHighlight = Boolean(
      activeHighlightCategory && item && item.category === activeHighlightCategory,
    );
    const isDimmed = Boolean(activeHighlightCategory && !matchesHighlight);

    return (
      <HotbarSlot
        key={`${slotType}-${index}`}
        slotRef={slotRef}
        itemId={itemId}
        isSelected={isSameSlot(selectedSlot, slotRef)}
        isDropTarget={isSameSlot(dropTarget, slotRef)}
        isAlignedHighlight={matchesHighlight}
        isDimmed={isDimmed}
        onSelect={onSelectSlot}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onDragEnd={onDragEnd}
        onHoverItem={onHoverItem}
      />
    );
  };

  return (
    <div
      className={`group/row ${gridClass} rounded-xl border px-3 py-2 transition-colors`}
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Kit Label & Quick Row Controls */}
      <div className="flex items-center justify-between gap-2 pr-1">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
            style={{
              backgroundColor: `color-mix(in srgb, ${kit.accent} 14%, var(--bg-surface-subtle))`,
              borderColor: `color-mix(in srgb, ${kit.accent} 38%, transparent)`,
            }}
          >
            {iconItem && (
              <img src={iconItem.texture} alt={kit.name} className="pixelated h-6 w-6" />
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold leading-tight">{kit.name}</div>
          </div>
        </div>

        {/* Subtle row actions visible on hover/focus */}
        <div className="flex shrink-0 flex-col gap-0.5 opacity-35 transition-opacity group-hover/row:opacity-100 focus-within:opacity-100">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled={!canMoveUp}
              onClick={() => onMoveKit(kit.id, -1)}
              title="Move kit up"
              aria-label={`Move ${kit.name} up`}
              className="cursor-pointer rounded p-0.5 hover:bg-black/10 disabled:cursor-not-allowed disabled:opacity-25 dark:hover:bg-white/10"
            >
              <ArrowUp className="h-3 w-3" />
            </button>
            <button
              type="button"
              disabled={!canMoveDown}
              onClick={() => onMoveKit(kit.id, 1)}
              title="Move kit down"
              aria-label={`Move ${kit.name} down`}
              className="cursor-pointer rounded p-0.5 hover:bg-black/10 disabled:cursor-not-allowed disabled:opacity-25 dark:hover:bg-white/10"
            >
              <ArrowDown className="h-3 w-3" />
            </button>
          </div>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onResetKit(kit.id)}
              title={`Reset ${kit.name} to default`}
              aria-label={`Reset ${kit.name}`}
              className="cursor-pointer rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onHideKit(kit.id)}
              title={`Hide ${kit.name}`}
              aria-label={`Hide ${kit.name}`}
              className="cursor-pointer rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
            >
              <EyeOff className="h-3 w-3" />
            </button>
          </div>
        </div>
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
