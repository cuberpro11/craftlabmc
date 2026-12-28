import type { CSSProperties } from 'react';
import { Shield } from 'lucide-react';
import { FINGERS_BY_ID } from './fingers';
import { ITEMS } from './items';
import type { FingerId, ItemCategory, SlotRef } from './types';

interface HotbarSlotProps {
  slotRef: SlotRef;
  itemId: string | null;
  fingerId: FingerId | null;
  isPaintMode: boolean;
  isSelected: boolean;
  isDropTarget: boolean;
  isAlignedHighlight: boolean;
  isDimmed: boolean;
  onSelect: (ref: SlotRef) => void;
  onPaintColumn: (colTarget: number | 'offhand') => void;
  onDragStart: (ref: SlotRef, itemCategory: ItemCategory | null) => void;
  onDragOver: (ref: SlotRef) => void;
  onDragLeave: (ref: SlotRef) => void;
  onDrop: (ref: SlotRef) => void;
  onDragEnd: () => void;
  onHoverItem: (category: ItemCategory | null, colIndex: number | null) => void;
}

export function HotbarSlot({
  slotRef,
  itemId,
  fingerId,
  isPaintMode,
  isSelected,
  isDropTarget,
  isAlignedHighlight,
  isDimmed,
  onSelect,
  onPaintColumn,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onHoverItem,
}: HotbarSlotProps) {
  const item = itemId ? ITEMS[itemId] : null;
  const finger = fingerId ? FINGERS_BY_ID[fingerId] : null;
  const colIndex = slotRef.slotType === 'offhand' ? 9 : slotRef.index;
  const colTarget: number | 'offhand' = slotRef.slotType === 'offhand' ? 'offhand' : slotRef.index;

  const classes = [
    'mc-slot kb-hotbar-slot group flex select-none items-center justify-center',
    isPaintMode
      ? 'cursor-crosshair'
      : item
        ? 'cursor-grab active:cursor-grabbing'
        : 'cursor-pointer',
    finger ? 'mc-slot-finger' : '',
    isSelected ? 'mc-slot-selected' : '',
    isAlignedHighlight ? 'mc-slot-aligned' : '',
    isDropTarget ? 'mc-slot-drop' : '',
    isDimmed ? 'mc-slot-dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const slotStyle = finger
    ? ({ '--finger-color': finger.color } as CSSProperties)
    : undefined;

  const handleActivate = () => {
    if (isPaintMode) {
      onPaintColumn(colTarget);
    } else {
      onSelect(slotRef);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      style={slotStyle}
      aria-label={
        item
          ? `${item.name} in ${slotRef.slotType === 'offhand' ? 'Offhand' : `Slot ${slotRef.index + 1}`}${
              finger ? ` (${finger.label})` : ''
            }`
          : `Empty ${slotRef.slotType === 'offhand' ? 'Offhand' : `Slot ${slotRef.index + 1}`}${
              finger ? ` (${finger.label})` : ''
            }`
      }
      draggable={!isPaintMode && Boolean(item)}
      onClick={handleActivate}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleActivate();
        }
      }}
      onDragStart={(e) => {
        if (isPaintMode || !item) {
          e.preventDefault();
          return;
        }
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', JSON.stringify(slotRef));
        onDragStart(slotRef, item.category);
      }}
      onDragOver={(e) => {
        if (isPaintMode) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        onDragOver(slotRef);
      }}
      onDragLeave={() => onDragLeave(slotRef)}
      onDrop={(e) => {
        if (isPaintMode) return;
        e.preventDefault();
        onDrop(slotRef);
      }}
      onDragEnd={onDragEnd}
      onMouseEnter={() => onHoverItem(item ? item.category : null, colIndex)}
      onMouseLeave={() => onHoverItem(null, null)}
      className={classes}
    >
      {item ? (
        <>
          <img
            src={item.texture}
            alt={item.name}
            draggable={false}
            className={`pixelated kb-hotbar-icon pointer-events-none transition-transform duration-100 group-hover:scale-110 ${
              item.enchanted ? 'mc-enchanted-glint' : ''
            }`}
          />
          {item.badge && (
            <span
              className="font-pixel pointer-events-none absolute right-[3px] bottom-[3px] text-[9px] leading-none"
              style={{
                color: item.badgeColor ?? '#ffffff',
                textShadow: '1px 1px 0 #000, -1px 0 0 #000, 0 1px 0 #000',
              }}
            >
              {item.badge}
            </span>
          )}
          {/* Crisp hover tooltip */}
          <div
            className="pointer-events-none absolute -top-9 left-1/2 z-40 hidden -translate-x-1/2 whitespace-nowrap rounded-md border px-2 py-1 text-[11px] font-semibold shadow-lg group-hover:block"
            style={{
              backgroundColor: '#0e1118',
              borderColor: finger ? finger.color : '#3b2d6b',
              color: '#f8fafc',
              boxShadow: '0 4px 14px rgba(0,0,0,0.45)',
            }}
          >
            {item.name}
            {finger && (
              <span className="ml-1.5" style={{ color: finger.color }}>
                · {finger.label}
              </span>
            )}
          </div>
        </>
      ) : slotRef.slotType === 'offhand' ? (
        <Shield className="pointer-events-none h-5 w-5 opacity-20" />
      ) : null}
    </div>
  );
}
