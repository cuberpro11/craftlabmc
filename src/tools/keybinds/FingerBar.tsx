import { Eraser, Eye, EyeOff, Hand, Wand2 } from 'lucide-react';
import { FINGERS } from './fingers';
import type { FingerId } from './types';

export type PaintFingerMode = FingerId | 'clear' | null;

interface FingerBarProps {
  activePaint: PaintFingerMode;
  showFingerColors: boolean;
  hasAnyFinger: boolean;
  onSelectPaint: (mode: PaintFingerMode) => void;
  onAutoAssign: () => void;
  onToggleShowColors: () => void;
}

export function FingerBar({
  activePaint,
  showFingerColors,
  hasAnyFinger,
  onSelectPaint,
  onAutoAssign,
  onToggleShowColors,
}: FingerBarProps) {
  return (
    <div
      className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: activePaint ? 'var(--accent)' : 'var(--border-subtle)',
      }}
    >
      {/* Left: Finger paint chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="mr-1 flex items-center gap-1.5 text-xs font-bold">
          <Hand className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
          <span>Fingers</span>
        </div>

        {FINGERS.map((finger) => {
          const isActive = activePaint === finger.id;
          return (
            <button
              key={finger.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectPaint(isActive ? null : finger.id)}
              title={`Click to paint columns with ${finger.label} (Esc to stop)`}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all"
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
          title="Click columns to clear their finger color"
          className="flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold transition-all"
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
      </div>

      {/* Right: Auto-fill & visibility toggle */}
      <div className="flex items-center gap-1.5">
        {activePaint && (
          <button
            type="button"
            onClick={() => onSelectPaint(null)}
            className="cursor-pointer rounded-md px-2 py-1 text-xs font-semibold"
            style={{ color: 'var(--accent)' }}
          >
            Done painting
          </button>
        )}

        <button
          type="button"
          onClick={onAutoAssign}
          title="Auto-assign fingers from your current keybinds"
          className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors"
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
            onClick={onToggleShowColors}
            title={showFingerColors ? 'Hide column colors' : 'Show column colors'}
            aria-label={showFingerColors ? 'Hide column colors' : 'Show column colors'}
            className="flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold transition-colors"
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
      </div>
    </div>
  );
}
