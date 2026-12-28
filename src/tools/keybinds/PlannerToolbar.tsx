import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Download,
  Layers,
  RotateCcw,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { ALIGNMENT_CATEGORIES, ITEMS } from './items';
import { KITS_BY_ID } from './kits';
import type { ItemCategory } from './types';

interface PlannerToolbarProps {
  kitOrder: string[];
  hiddenKitIds: string[];
  showOffhand: boolean;
  pinnedCategory: ItemCategory | null;
  exporting: boolean;
  onToggleKitVisibility: (kitId: string) => void;
  onShowAllKits: () => void;
  onMoveKit: (kitId: string, direction: -1 | 1) => void;
  onToggleOffhand: () => void;
  onTogglePinnedCategory: (cat: ItemCategory | null) => void;
  onResetAllLayouts: () => void;
  onResetKeybinds: () => void;
  onClearFingers: () => void;
  onExportPng: () => void;
}

type OpenMenu = 'kits' | 'highlight' | 'reset' | null;

export function PlannerToolbar({
  kitOrder,
  hiddenKitIds,
  showOffhand,
  pinnedCategory,
  exporting,
  onToggleKitVisibility,
  onShowAllKits,
  onMoveKit,
  onToggleOffhand,
  onTogglePinnedCategory,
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

  const hiddenSet = new Set(hiddenKitIds);
  const visibleCount = kitOrder.length - hiddenKitIds.length;
  const activeCategoryMeta = pinnedCategory
    ? ALIGNMENT_CATEGORIES.find((c) => c.id === pinnedCategory) ?? null
    : null;

  return (
    <div
      ref={barRef}
      className="mb-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Left Controls: Kits, Highlight Item, Offhand */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Kits Visibility & Order Popover */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={openMenu === 'kits'}
            onClick={() => setOpenMenu((m) => (m === 'kits' ? null : 'kits'))}
            className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: openMenu === 'kits' ? 'var(--accent)' : 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Layers className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            <span>
              Kits ({visibleCount}/{kitOrder.length})
            </span>
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          </button>

          {openMenu === 'kits' && (
            <div
              className="absolute top-full left-0 z-40 mt-2 w-72 rounded-xl border p-2 shadow-2xl"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div
                className="mb-1.5 flex items-center justify-between border-b px-2 pb-1.5"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <span className="text-xs font-bold">Kits</span>
                {hiddenKitIds.length > 0 && (
                  <button
                    type="button"
                    onClick={onShowAllKits}
                    className="cursor-pointer text-xs font-semibold"
                    style={{ color: 'var(--accent)' }}
                  >
                    Show all
                  </button>
                )}
              </div>

              <div className="max-h-80 space-y-0.5 overflow-y-auto">
                {kitOrder.map((kitId, idx) => {
                  const kit = KITS_BY_ID[kitId];
                  if (!kit) return null;
                  const isVisible = !hiddenSet.has(kitId);
                  const icon = ITEMS[kit.iconItemId];
                  return (
                    <div
                      key={kitId}
                      className="flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleKitVisibility(kitId)}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left text-xs font-semibold"
                      >
                        <span
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                          style={
                            isVisible
                              ? {
                                  backgroundColor: 'var(--accent)',
                                  borderColor: 'var(--accent)',
                                  color: '#ffffff',
                                }
                              : { borderColor: 'var(--border-strong)' }
                          }
                        >
                          {isVisible && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        {icon && (
                          <img src={icon.texture} alt="" className="pixelated h-4 w-4 shrink-0" />
                        )}
                        <span className="truncate" style={{ opacity: isVisible ? 1 : 0.45 }}>
                          {kit.name}
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onMoveKit(kitId, -1)}
                          title={`Move ${kit.name} up`}
                          aria-label={`Move ${kit.name} up`}
                          className="cursor-pointer rounded p-1 opacity-60 hover:bg-black/10 hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-20 dark:hover:bg-white/10"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === kitOrder.length - 1}
                          onClick={() => onMoveKit(kitId, 1)}
                          title={`Move ${kit.name} down`}
                          aria-label={`Move ${kit.name} down`}
                          className="cursor-pointer rounded p-1 opacity-60 hover:bg-black/10 hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-20 dark:hover:bg-white/10"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Highlight Item Popover (replaces 12 permanent pills) */}
        <div className="relative flex items-center">
          <button
            type="button"
            aria-expanded={openMenu === 'highlight'}
            onClick={() => setOpenMenu((m) => (m === 'highlight' ? null : 'highlight'))}
            className={`flex cursor-pointer items-center gap-2 border px-3 py-1.5 text-xs font-semibold transition-colors ${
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
                    color: 'var(--text-primary)',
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
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </>
            )}
          </button>

          {activeCategoryMeta && (
            <button
              type="button"
              onClick={() => onTogglePinnedCategory(null)}
              title="Clear item highlight"
              aria-label="Clear item highlight"
              className="flex cursor-pointer items-center justify-center rounded-r-lg border px-2 py-1.5"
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
              className="absolute top-full left-0 z-40 mt-2 w-72 rounded-xl border p-2.5 shadow-2xl"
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

        {/* Offhand Toggle */}
        <button
          type="button"
          onClick={onToggleOffhand}
          aria-pressed={showOffhand}
          className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors"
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
      </div>

      {/* Right Controls: Unified Reset Menu & Export PNG */}
      <div className="flex items-center gap-2">
        <div className="relative">
          <button
            type="button"
            aria-expanded={openMenu === 'reset'}
            onClick={() => setOpenMenu((m) => (m === 'reset' ? null : 'reset'))}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: openMenu === 'reset' ? 'var(--accent)' : 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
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

        <button
          type="button"
          disabled={exporting || visibleCount === 0}
          onClick={onExportPng}
          className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Download className="h-3.5 w-3.5" />
          <span>{exporting ? 'Exporting...' : 'Export PNG'}</span>
        </button>
      </div>
    </div>
  );
}
