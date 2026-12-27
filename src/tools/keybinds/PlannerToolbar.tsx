import { useEffect, useRef, useState } from 'react';
import { Check, Download, Eye, RotateCcw, Shield, Sparkles, X } from 'lucide-react';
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
  onToggleOffhand: () => void;
  onTogglePinnedCategory: (cat: ItemCategory | null) => void;
  onResetAllLayouts: () => void;
  onExportPng: () => void;
}

export function PlannerToolbar({
  kitOrder,
  hiddenKitIds,
  showOffhand,
  pinnedCategory,
  exporting,
  onToggleKitVisibility,
  onShowAllKits,
  onToggleOffhand,
  onTogglePinnedCategory,
  onResetAllLayouts,
  onExportPng,
}: PlannerToolbarProps) {
  const [kitsOpen, setKitsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!kitsOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setKitsOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [kitsOpen]);

  const hiddenSet = new Set(hiddenKitIds);
  const visibleCount = kitOrder.length - hiddenKitIds.length;

  return (
    <div className="mb-4 space-y-3">
      {/* Top Action Row */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {/* Kits Visibility Popover */}
          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setKitsOpen((o) => !o)}
              className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: kitsOpen ? 'var(--accent)' : 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Eye className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span>
                Kits ({visibleCount}/{kitOrder.length})
              </span>
            </button>

            {kitsOpen && (
              <div
                className="absolute top-full left-0 z-40 mt-2 w-64 rounded-xl border p-2 shadow-2xl"
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <div
                  className="mb-1.5 flex items-center justify-between border-b px-2 pb-1.5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <span className="text-xs font-bold">Visible mcpvp.club Kits</span>
                  {hiddenKitIds.length > 0 && (
                    <button
                      type="button"
                      onClick={onShowAllKits}
                      className="cursor-pointer text-[11px] font-semibold"
                      style={{ color: 'var(--accent)' }}
                    >
                      Show all
                    </button>
                  )}
                </div>

                <div className="max-h-72 space-y-0.5 overflow-y-auto">
                  {kitOrder.map((kitId) => {
                    const kit = KITS_BY_ID[kitId];
                    if (!kit) return null;
                    const isVisible = !hiddenSet.has(kitId);
                    const icon = ITEMS[kit.iconItemId];
                    return (
                      <button
                        key={kitId}
                        type="button"
                        onClick={() => onToggleKitVisibility(kitId)}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs font-medium transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                      >
                        <div className="flex items-center gap-2">
                          {icon && (
                            <img src={icon.texture} alt="" className="pixelated h-4 w-4" />
                          )}
                          <span style={{ opacity: isVisible ? 1 : 0.45 }}>{kit.name}</span>
                        </div>
                        <span
                          className="flex h-4 w-4 items-center justify-center rounded border"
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
            <span>Offhand: {showOffhand ? 'On' : 'Off'}</span>
          </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResetAllLayouts}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Kits</span>
          </button>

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

      {/* Cross-Kit Item Alignment Highlight Pills */}
      <div
        className="flex flex-wrap items-center gap-1.5 rounded-xl border px-3 py-2"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <Sparkles
          className="mr-0.5 h-3.5 w-3.5 shrink-0"
          style={{ color: 'var(--highlight-ring)' }}
          aria-hidden="true"
        />

        {ALIGNMENT_CATEGORIES.map((cat) => {
          const isActive = pinnedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onTogglePinnedCategory(isActive ? null : cat.id)}
              className="flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold transition-all"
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
                className="pixelated h-3.5 w-3.5"
                style={{ filter: 'drop-shadow(0 1px 1px rgba(0, 0, 0, 0.45))' }}
              />
              <span>{cat.label}</span>
            </button>
          );
        })}

        {pinnedCategory && (
          <button
            type="button"
            onClick={() => onTogglePinnedCategory(null)}
            className="ml-auto flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-3 w-3" />
            <span>Clear</span>
          </button>
        )}
      </div>
    </div>
  );
}
