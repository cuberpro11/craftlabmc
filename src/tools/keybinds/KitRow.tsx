import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, EyeOff, MoreHorizontal, RotateCcw } from 'lucide-react';
import { HotbarSlot } from './HotbarSlot';
import { ITEMS } from './items';
import type { FingerId, ItemCategory, KitDefinition, KitLayout, SlotRef } from './types';

interface KitRowProps {
  kit: KitDefinition;
  layout: KitLayout;
  showOffhand: boolean;
  slotFingers: (FingerId | null)[];
  offhandFinger: FingerId | null;
  showFingerColors: boolean;
  isPaintMode: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  selectedSlot: SlotRef | null;
  dropTarget: SlotRef | null;
  activeHighlightCategory: ItemCategory | null;
  onSelectSlot: (ref: SlotRef) => void;
  onPaintColumn: (colTarget: number | 'offhand') => void;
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
  slotFingers,
  offhandFinger,
  showFingerColors,
  isPaintMode,
  canMoveUp,
  canMoveDown,
  selectedSlot,
  dropTarget,
  activeHighlightCategory,
  onSelectSlot,
  onPaintColumn,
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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const iconItem = ITEMS[kit.iconItemId];
  const gridClass = showOffhand ? 'keybind-grid-10' : 'keybind-grid-9';

  const renderSlot = (slotType: 'hotbar' | 'offhand', index: number, itemId: string | null) => {
    const slotRef: SlotRef = { kitId: kit.id, slotType, index };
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

    return (
      <HotbarSlot
        key={`${slotType}-${index}`}
        slotRef={slotRef}
        itemId={itemId}
        fingerId={fingerId}
        isPaintMode={isPaintMode}
        isSelected={isSameSlot(selectedSlot, slotRef)}
        isDropTarget={isSameSlot(dropTarget, slotRef)}
        isAlignedHighlight={matchesHighlight}
        isDimmed={isDimmed}
        onSelect={onSelectSlot}
        onPaintColumn={onPaintColumn}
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
      {/* Kit Label & Clean Single Hover Menu */}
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

        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-label={`${kit.name} options`}
            title={`${kit.name} options`}
            onClick={() => setMenuOpen((o) => !o)}
            className={`cursor-pointer rounded-md p-1.5 transition-opacity hover:bg-black/10 dark:hover:bg-white/10 ${
              menuOpen ? 'opacity-100' : 'opacity-0 group-hover/row:opacity-100 focus:opacity-100'
            }`}
            style={{ color: 'var(--text-secondary)' }}
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>

          {menuOpen && (
            <div
              className="absolute top-full right-0 z-40 mt-1 w-40 rounded-xl border p-1 shadow-2xl"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <button
                type="button"
                disabled={!canMoveUp}
                onClick={() => {
                  onMoveKit(kit.id, -1);
                  setMenuOpen(false);
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-35 dark:hover:bg-white/5"
              >
                <ArrowUp className="h-3.5 w-3.5" />
                <span>Move Up</span>
              </button>
              <button
                type="button"
                disabled={!canMoveDown}
                onClick={() => {
                  onMoveKit(kit.id, 1);
                  setMenuOpen(false);
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-35 dark:hover:bg-white/5"
              >
                <ArrowDown className="h-3.5 w-3.5" />
                <span>Move Down</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetKit(kit.id);
                  setMenuOpen(false);
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Kit</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onHideKit(kit.id);
                  setMenuOpen(false);
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-rose-400 hover:bg-black/5 dark:hover:bg-white/5"
              >
                <EyeOff className="h-3.5 w-3.5" />
                <span>Hide Kit</span>
              </button>
            </div>
          )}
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
