import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  Eraser,
  Eye,
  EyeOff,
  RotateCcw,
  Shield,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { FINGERS } from './fingers';
import { ALIGNMENT_CATEGORIES } from './items';
import type { FingerId, ItemCategory } from './types';

export type PaintFingerMode = FingerId | 'clear' | null;

interface PlannerToolbarProps {
  visibleCount: number;
  hiddenCount: number;
  showOffhand: boolean;
  pinnedCategory: ItemCategory | null;
  activePaint: PaintFingerMode;
  showFingerColors: boolean;
  hasAnyFinger: boolean;
  exporting: boolean;
  onShowAllKits: () => void;
  onToggleOffhand: () => void;
  onTogglePinnedCategory: (cat: ItemCategory | null) => void;
  onSelectPaint: (mode: PaintFingerMode) => void;
  onAutoAssignFingers: () => void;
  onToggleShowFingerColors: () => void;
  onResetAllLayouts: () => void;
  onResetKeybinds: () => void;
  onClearFingers: () => void;
  onExportPng: () => void;
}

type OpenMenu = 'highlight' | 'reset' | null;

export function PlannerToolbar({
  visibleCount,
  hiddenCount,
  showOffhand,
  pinnedCategory,
  activePaint,
  showFingerColors,
  hasAnyFinger,
  exporting,
  onShowAllKits,
  onToggleOffhand,
  onTogglePinnedCategory,
  onSelectPaint,
  onAutoAssignFingers,
  onToggleShowFingerColors,
  onResetAllLayouts,
  onResetKeybinds,
  onClearFingers,
  onExportPng,
}: PlannerToolbarProps) {
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [openMenu]);

  const activeCategoryMeta = pinnedCategory
    ? ALIGNMENT_CATEGORIES.find((c) => c.id === pinnedCategory) ?? null
    : null;

  return (
    <div
      ref={barRef}
      className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: activePaint ? 'var(--accent)' : 'var(--border-subtle)',
      }}
    >
      {/* Left: Compact Finger Color Painter Strip */}
      <div className="flex flex-wrap items-center gap-1">
        {FINGERS.map((finger) => {
          const isActive = activePaint === finger.id;
          return (
            <button
              key={finger.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectPaint(isActive ? null : finger.id)}
              title={`Paint columns with ${finger.label} (Esc to stop)`}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold transition-all"
              style={
                isActive
                  ? {
                      backgroundColor: `color-mix(in srgb, ${finger.color} 22%, var(--bg-surface))`,
                      borderColor: finger.color,
                      color: 'var(--text-primary)',
                      boxShadow: `0 0 0 2px color-mix(in srgb, ${finger.color} 35%, transparent)`,
                    }
                  : {
                      backgroundColor: 'var(--bg-surface-subtle)',
                      borderColor: 'transparent',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: finger.color }}
              />
              <span>{finger.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          aria-pressed={activePaint === 'clear'}
          onClick={() => onSelectPaint(activePaint === 'clear' ? null : 'clear')}
          title="Click columns to clear finger color"
          aria-label="Clear finger color painter"
          className="flex cursor-pointer items-center rounded-lg border px-2 py-1 text-xs font-semibold transition-all"
          style={
            activePaint === 'clear'
              ? {
                  backgroundColor: 'rgba(239, 68, 68, 0.16)',
                  borderColor: '#ef4444',
                  color: '#ef4444',
                }
              : {
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'transparent',
                  color: 'var(--text-secondary)',
                }
          }
        >
          <Eraser className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onAutoAssignFingers}
          title="Auto-assign fingers from current keybinds"
          className="flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold transition-colors"
          style={{
            backgroundColor: 'var(--bg-surface-subtle)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <Wand2 className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
          <span>Auto</span>
        </button>

        {hasAnyFinger && (
          <button
            type="button"
            aria-pressed={showFingerColors}
            onClick={onToggleShowFingerColors}
            title={showFingerColors ? 'Hide column colors' : 'Show column colors'}
            aria-label={showFingerColors ? 'Hide column colors' : 'Show column colors'}
            className="flex cursor-pointer items-center rounded-lg border px-2 py-1 text-xs font-semibold transition-colors"
            style={
              showFingerColors
                ? {
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)',
                    color: 'var(--accent)',
                  }
                : {
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }
            }
          >
            {showFingerColors ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>
        )}

        {activePaint && (
          <button
            type="button"
            onClick={() => onSelectPaint(null)}
            className="cursor-pointer rounded-md px-2 py-1 text-xs font-semibold"
            style={{ color: 'var(--accent)' }}
          >
            Done
          </button>
        )}
      </div>

      {/* Right: Show Hidden (only when kits hidden), Offhand, Highlight, Reset, Export PNG */}
      <div className="flex flex-wrap items-center gap-1.5">
        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={onShowAllKits}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'color-mix(in srgb, var(--accent) 50%, transparent)',
              color: 'var(--accent)',
            }}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Show All ({hiddenCount} hidden)</span>
          </button>
        )}

        {/* Offhand Toggle */}
        <button
          type="button"
          onClick={onToggleOffhand}
          aria-pressed={showOffhand}
          title="Toggle Offhand column"
          className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors"
          style={
            showOffhand
              ? {
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'color-mix(in srgb, var(--accent) 50%, transparent)',
                  color: 'var(--accent)',
                }
              : {
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }
          }
        >
          <Shield className="h-3.5 w-3.5" />
          <span>Offhand</span>
        </button>

        {/* Highlight Item Popover */}
        <div className="relative flex items-center">
          <button
            type="button"
            aria-expanded={openMenu === 'highlight'}
            onClick={() => setOpenMenu((m) => (m === 'highlight' ? null : 'highlight'))}
            className={`flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 text-xs font-semibold transition-colors ${
              activeCategoryMeta ? 'rounded-l-lg border-r-0' : 'rounded-lg'
            }`}
            style={
              activeCategoryMeta
                ? {
                    backgroundColor: 'var(--highlight-bg)',
                    borderColor: 'var(--highlight-ring)',
                    color: 'var(--text-primary)',
                  }
                : {
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: openMenu === 'highlight' ? 'var(--accent)' : 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }
            }
          >
            {activeCategoryMeta ? (
              <>
                <img
                  src={activeCategoryMeta.iconTexture}
                  alt=""
                  className="pixelated h-3.5 w-3.5"
                  style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.45))' }}
                />
                <span>{activeCategoryMeta.label}</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--highlight-ring)' }} />
                <span>Highlight</span>
              </>
            )}
          </button>

          {activeCategoryMeta && (
            <button
              type="button"
              onClick={() => onTogglePinnedCategory(null)}
              title="Clear item highlight"
              aria-label="Clear item highlight"
              className="flex cursor-pointer items-center justify-center rounded-r-lg border px-1.5 py-1"
              style={{
                backgroundColor: 'var(--highlight-bg)',
                borderColor: 'var(--highlight-ring)',
                color: 'var(--text-primary)',
              }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {openMenu === 'highlight' && (
            <div
              className="absolute top-full right-0 z-40 mt-2 w-72 rounded-xl border p-2.5 shadow-2xl"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div className="grid grid-cols-2 gap-1.5">
                {ALIGNMENT_CATEGORIES.map((cat) => {
                  const isActive = pinnedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onTogglePinnedCategory(isActive ? null : cat.id);
                        setOpenMenu(null);
                      }}
                      className="flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors"
                      style={
                        isActive
                          ? {
                              backgroundColor: 'var(--highlight-bg)',
                              borderColor: 'var(--highlight-ring)',
                              color: 'var(--text-primary)',
                            }
                          : {
                              backgroundColor: 'var(--bg-surface-subtle)',
                              borderColor: 'transparent',
                              color: 'var(--text-secondary)',
                            }
                      }
                    >
                      <img
                        src={cat.iconTexture}
                        alt=""
                        className="pixelated h-4 w-4 shrink-0"
                        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.45))' }}
                      />
                      <span className="truncate">{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Reset Dropdown */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={openMenu === 'reset'}
            onClick={() => setOpenMenu((m) => (m === 'reset' ? null : 'reset'))}
            className="flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: openMenu === 'reset' ? 'var(--accent)' : 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <ChevronDown className="h-3 w-3 opacity-60" />
          </button>

          {openMenu === 'reset' && (
            <div
              className="absolute top-full right-0 z-40 mt-2 w-48 rounded-xl border p-1.5 shadow-2xl"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  onResetAllLayouts();
                  setOpenMenu(null);
                }}
                className="flex w-full cursor-pointer items-center rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5"
              >
                Reset Kit Layouts
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetKeybinds();
                  setOpenMenu(null);
                }}
                className="flex w-full cursor-pointer items-center rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5"
              >
                Reset Keybinds
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearFingers();
                  setOpenMenu(null);
                }}
                className="flex w-full cursor-pointer items-center rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5"
              >
                Clear Finger Colors
              </button>
            </div>
          )}
        </div>

        {/* Export PNG */}
        <button
          type="button"
          disabled={exporting || visibleCount === 0}
          onClick={onExportPng}
          className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold text-white shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Download className="h-3.5 w-3.5" />
          <span>{exporting ? 'Exporting...' : 'PNG'}</span>
        </button>
      </div>
    </div>
  );
}
