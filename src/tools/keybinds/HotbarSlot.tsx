import type { CSSProperties } from 'react';
import { Shield } from 'lucide-react';
import { FINGERS_BY_ID } from './fingers';
import { ITEMS } from './items';
import type { FingerId, ItemCategory, SlotConflict, SlotRef } from './types';

interface HotbarSlotProps {
  slotRef: SlotRef;
  itemId: string | null;
  fingerId: FingerId | null;
  conflicts: SlotConflict[];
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

function ConflictXSvg({ color, className }: { color: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      style={{ filter: 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85))' }}
    >
      {/* Thick dark outline for readability over any item or finger color */}
      <path
        d="M5 5L19 19M19 5L5 19"
        stroke="#090b10"
        strokeWidth="6.2"
        strokeLinecap="round"
      />
      <path
        d="M5 5L19 19M19 5L5 19"
        stroke={color}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HotbarSlot({
  slotRef,
  itemId,
  fingerId,
  conflicts,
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

  const conflictSummary =
    conflicts.length > 0 ? ` — Conflict: ${conflicts.map((c) => c.ruleName).join(', ')}` : '';

  return (
    <div
      role="button"
      tabIndex={0}
      style={slotStyle}
      aria-label={
        item
          ? `${item.name} in ${slotRef.slotType === 'offhand' ? 'Offhand' : `Slot ${slotRef.index + 1}`}${
              finger ? ` (${finger.label})` : ''
            }${conflictSummary}`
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
        e.stopPropagation();
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('application/x-craftlab-slot', JSON.stringify(slotRef));
        onDragStart(slotRef, item.category);
      }}
      onDragOver={(e) => {
        if (isPaintMode) return;
        if (e.dataTransfer.types.includes('application/x-craftlab-row')) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'move';
        onDragOver(slotRef);
      }}
      onDragLeave={(e) => {
        if (e.dataTransfer.types.includes('application/x-craftlab-row')) return;
        onDragLeave(slotRef);
      }}
      onDrop={(e) => {
        if (isPaintMode) return;
        if (e.dataTransfer.types.includes('application/x-craftlab-row')) return;
        e.preventDefault();
        e.stopPropagation();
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

          {/* Color-Coded Same-Finger Conflict X Overlay */}
          {conflicts.length === 1 && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <ConflictXSvg color={conflicts[0].color} className="h-[78%] w-[78%]" />
            </div>
          )}

          {conflicts.length >= 2 && (
            <div className="pointer-events-none absolute inset-0 z-10 flex flex-wrap items-center justify-center gap-0.5 p-1">
              {conflicts.slice(0, 4).map((c) => (
                <ConflictXSvg key={c.ruleId} color={c.color} className="h-[44%] w-[44%]" />
              ))}
            </div>
          )}

          {/* Crisp hover tooltip (includes any active Same-Finger Conflicts) */}
          <div
            className="pointer-events-none absolute -top-10 left-1/2 z-40 hidden -translate-x-1/2 whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-semibold shadow-lg group-hover:block"
            style={{
              backgroundColor: '#0e1118',
              borderColor:
                conflicts.length > 0 ? conflicts[0].color : finger ? finger.color : '#3b2d6b',
              color: '#f8fafc',
              boxShadow: '0 4px 14px rgba(0,0,0,0.45)',
            }}
          >
            <div>
              {item.name}
              {finger && (
                <span className="ml-1.5" style={{ color: finger.color }}>
                  · {finger.label}
                </span>
              )}
            </div>
            {conflicts.map((c) => (
              <div key={c.ruleId} className="mt-0.5 text-[10px]" style={{ color: c.color }}>
                ✕ {c.ruleName} (same finger: {FINGERS_BY_ID[c.fingerId]?.label ?? c.fingerId})
              </div>
            ))}
          </div>
        </>
      ) : slotRef.slotType === 'offhand' ? (
        <Shield className="pointer-events-none h-5 w-5 opacity-20" />
      ) : null}
    </div>
  );
}
