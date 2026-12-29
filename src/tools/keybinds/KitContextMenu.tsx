import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  EyeOff,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ITEMS } from './items';
import { KITS_BY_ID } from './kits';
import type { KitRowInstance } from './types';

interface KitContextMenuProps {
  x: number;
  y: number;
  targetRow: KitRowInstance;
  allRows: KitRowInstance[];
  hiddenRowIds: string[];
  ruleCount: number;
  onClose: () => void;
  onOpenRules: (baseKitId: string) => void;
  onDuplicate: (rowId: string) => void;
  onResetRow: (rowId: string) => void;
  onToggleRowVisibility: (rowId: string) => void;
  onDeleteDuplicate: (rowId: string) => void;
  onShowAllRows: () => void;
}

export function KitContextMenu({
  x,
  y,
  targetRow,
  allRows,
  hiddenRowIds,
  ruleCount,
  onClose,
  onOpenRules,
  onDuplicate,
  onResetRow,
  onToggleRowVisibility,
  onDeleteDuplicate,
  onShowAllRows,
}: KitContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  const targetKit = KITS_BY_ID[targetRow.baseKitId];
  const targetIcon = targetKit ? ITEMS[targetKit.iconItemId] : null;
  const displayName = targetRow.label ?? targetKit?.name ?? targetRow.rowId;
  const hiddenSet = new Set(hiddenRowIds);

  // Clamp position inside viewport after measuring menu size
  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 12;
    const left = Math.max(pad, Math.min(x, window.innerWidth - rect.width - pad));
    const top = Math.max(pad, Math.min(y, window.innerHeight - rect.height - pad));
    setPos({ left, top });
  }, [x, y]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={`${displayName} actions`}
      style={{
        position: 'fixed',
        left: pos.left,
        top: pos.top,
        backgroundColor: 'var(--bg-surface-elevated)',
        borderColor: 'var(--border-strong)',
      }}
      className="z-50 w-64 rounded-xl border p-1.5 shadow-2xl"
    >
      {/* Header */}
      <div
        className="mb-1 flex items-center gap-2 border-b px-2.5 py-1.5"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {targetIcon && <img src={targetIcon.texture} alt="" className="pixelated h-4 w-4" />}
        <span className="truncate text-xs font-bold">{displayName}</span>
      </div>

      {/* Primary Actions */}
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onOpenRules(targetRow.baseKitId);
          onClose();
        }}
        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5"
      >
        <span className="flex items-center gap-2">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
          <span>Same-Finger Conflicts...</span>
        </span>
        {ruleCount > 0 && (
          <span
            className="rounded px-1.5 py-0.5 text-[10px] font-bold"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            {ruleCount}
          </span>
        )}
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onDuplicate(targetRow.rowId);
          onClose();
        }}
        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5"
      >
        <Copy className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
        <span>Duplicate Kit</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onResetRow(targetRow.rowId);
          onClose();
        }}
        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        <span>Reset Kit</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onToggleRowVisibility(targetRow.rowId);
          onClose();
        }}
        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5"
      >
        <EyeOff className="h-3.5 w-3.5" />
        <span>Hide {displayName}</span>
      </button>

      {targetRow.isDuplicate && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onDeleteDuplicate(targetRow.rowId);
            onClose();
          }}
          className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-rose-400 hover:bg-black/5 dark:hover:bg-white/5"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete Duplicate</span>
        </button>
      )}

      {/* Show / Hide Kits Section */}
      <div
        className="mt-1.5 border-t pt-1.5"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="mb-1 flex items-center justify-between px-2.5">
          <span
            className="text-[11px] font-bold uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            Show / Hide Kits
          </span>
          {hiddenRowIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onShowAllRows();
                onClose();
              }}
              className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold"
              style={{ color: 'var(--accent)' }}
            >
              <Eye className="h-3 w-3" />
              <span>Show all</span>
            </button>
          )}
        </div>

        <div className="max-h-52 space-y-0.5 overflow-y-auto pr-0.5">
          {allRows.map((row) => {
            const def = KITS_BY_ID[row.baseKitId];
            if (!def) return null;
            const icon = ITEMS[def.iconItemId];
            const isVisible = !hiddenSet.has(row.rowId);
            const rowName = row.label ?? def.name;
            return (
              <button
                key={row.rowId}
                type="button"
                onClick={() => onToggleRowVisibility(row.rowId)}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5"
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
                {icon && <img src={icon.texture} alt="" className="pixelated h-4 w-4 shrink-0" />}
                <span className="truncate" style={{ opacity: isVisible ? 1 : 0.45 }}>
                  {rowName}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
