import { useEffect, useRef, useState } from 'react';
import { Keyboard, X } from 'lucide-react';
import { FINGERS, FINGERS_BY_ID } from './fingers';
import { formatKeyboardEvent, formatMouseButton, formatWheelDirection } from './storage';
import type { FingerId } from './types';

interface KeybindsRowProps {
  keybinds: string[];
  offhandKeybind: string;
  showOffhand: boolean;
  slotFingers: (FingerId | null)[];
  offhandFinger: FingerId | null;
  showFingerColors: boolean;
  isPaintMode: boolean;
  hoveredColIndex: number | null;
  onChangeKeybind: (index: number | 'offhand', value: string) => void;
  onSetColumnFinger: (target: number | 'offhand', finger: FingerId | null) => void;
  onPaintColumn: (target: number | 'offhand') => void;
}

type KeyTarget = number | 'offhand';

export function KeybindsRow({
  keybinds,
  offhandKeybind,
  showOffhand,
  slotFingers,
  offhandFinger,
  showFingerColors,
  isPaintMode,
  hoveredColIndex,
  onChangeKeybind,
  onSetColumnFinger,
  onPaintColumn,
}: KeybindsRowProps) {
  const [listeningTarget, setListeningTarget] = useState<KeyTarget | null>(null);
  const [typingTarget, setTypingTarget] = useState<KeyTarget | null>(null);
  const [pickerTarget, setPickerTarget] = useState<KeyTarget | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  // Focus inline input when entering direct-type mode
  useEffect(() => {
    if (typingTarget !== null) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [typingTarget]);

  // Close finger picker popover on outside click or Esc
  useEffect(() => {
    if (pickerTarget === null) return;
    const onOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerTarget(null);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerTarget(null);
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [pickerTarget]);

  // Global listener while click-to-record is active
  useEffect(() => {
    if (listeningTarget === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningTarget(null);
        return;
      }
      const formatted = formatKeyboardEvent(e);
      if (formatted) {
        onChangeKeybind(listeningTarget, formatted);
        setListeningTarget(null);
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button === 0) {
        const targetEl = e.target as HTMLElement | null;
        if (targetEl?.closest('[data-keycap-control="true"]')) {
          return;
        }
        setListeningTarget(null);
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const formatted = formatMouseButton(e.button);
      if (formatted) {
        onChangeKeybind(listeningTarget, formatted);
        setListeningTarget(null);
      }
    };

    const handleAuxClick = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const dir = formatWheelDirection(e.deltaY);
      if (dir) {
        onChangeKeybind(listeningTarget, dir);
        setListeningTarget(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('mousedown', handleMouseDown, true);
    window.addEventListener('auxclick', handleAuxClick, true);
    window.addEventListener('contextmenu', handleContextMenu, true);
    window.addEventListener('wheel', handleWheel, { passive: false, capture: true });

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('mousedown', handleMouseDown, true);
      window.removeEventListener('auxclick', handleAuxClick, true);
      window.removeEventListener('contextmenu', handleContextMenu, true);
      window.removeEventListener('wheel', handleWheel, true);
    };
  }, [listeningTarget, onChangeKeybind]);

  const startTyping = (target: KeyTarget, currentVal: string) => {
    setListeningTarget(null);
    setPickerTarget(null);
    setTypingTarget(target);
    setDraftValue(currentVal);
  };

  const commitTyping = () => {
    if (typingTarget === null) return;
    const cleaned = draftValue.trim().slice(0, 8);
    if (cleaned) {
      onChangeKeybind(typingTarget, cleaned);
    }
    setTypingTarget(null);
  };

  const renderKeyCell = (
    target: KeyTarget,
    value: string,
    slotLabel: string,
    colIdx: number,
    assignedFingerId: FingerId | null,
  ) => {
    const isListening = listeningTarget === target;
    const isTyping = typingTarget === target;
    const isPickerOpen = pickerTarget === target;
    const isColHovered = hoveredColIndex === colIdx;
    const finger = showFingerColors && assignedFingerId ? FINGERS_BY_ID[assignedFingerId] : null;
    const rawFinger = assignedFingerId ? FINGERS_BY_ID[assignedFingerId] : null;

    return (
      <div key={String(target)} className="relative flex w-[58px] flex-col items-center gap-1.5">
        {isTyping ? (
          <input
            ref={inputRef}
            data-keycap-control="true"
            type="text"
            value={draftValue}
            maxLength={8}
            onChange={(e) => setDraftValue(e.target.value)}
            onBlur={commitTyping}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitTyping();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setTypingTarget(null);
              }
            }}
            aria-label={`Type keybind for ${slotLabel}`}
            className="font-mono-key h-10 w-[56px] rounded-md border-2 px-1 text-center text-xs font-bold uppercase outline-none"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--accent)',
              color: 'var(--text-primary)',
            }}
          />
        ) : (
          <button
            type="button"
            data-keycap-control="true"
            onClick={() => {
              if (isPaintMode) {
                onPaintColumn(target);
                return;
              }
              setTypingTarget(null);
              setPickerTarget(null);
              setListeningTarget((prev) => (prev === target ? null : target));
            }}
            onDoubleClick={() => {
              if (isPaintMode) return;
              startTyping(target, value);
            }}
            title={
              isPaintMode
                ? `Click to paint ${slotLabel} column`
                : isListening
                  ? 'Press any key, mouse button, or scroll wheel (Esc to cancel)'
                  : 'Click to bind key/mouse · Double-click to type'
            }
            className={`mc-keycap font-mono-key flex h-10 w-[56px] items-center justify-center rounded-md px-1 text-xs font-bold tracking-tight ${
              isPaintMode ? 'cursor-crosshair' : 'cursor-pointer'
            } ${isListening ? 'mc-keycap-listening' : ''} ${
              isColHovered ? 'mc-keycap-col-active' : ''
            }`}
            style={{
              color: isListening ? '#facc15' : 'var(--text-primary)',
              borderColor: !isListening && finger ? finger.color : undefined,
              backgroundColor:
                !isListening && finger
                  ? `color-mix(in srgb, var(--mc-keycap-bg) 76%, ${finger.color} 24%)`
                  : undefined,
            }}
          >
            <span className="truncate">{isListening ? '...' : value}</span>
          </button>
        )}

        {/* Clickable Finger Pill directly beneath each keycap */}
        <div className="relative w-[56px]" ref={isPickerOpen ? pickerRef : undefined}>
          <button
            type="button"
            data-keycap-control="true"
            onClick={() => {
              if (isPaintMode) {
                onPaintColumn(target);
                return;
              }
              setListeningTarget(null);
              setTypingTarget(null);
              setPickerTarget((prev) => (prev === target ? null : target));
            }}
            aria-label={`Assign finger for ${slotLabel}`}
            title={
              rawFinger
                ? `${rawFinger.label} — click to change finger`
                : `Assign finger to ${slotLabel}`
            }
            className={`flex h-5 w-full items-center justify-center gap-1 rounded text-[10px] font-bold transition-colors ${
              isPaintMode ? 'cursor-crosshair' : 'cursor-pointer'
            }`}
            style={
              rawFinger
                ? {
                    backgroundColor: `color-mix(in srgb, ${rawFinger.color} ${
                      showFingerColors ? '22%' : '10%'
                    }, var(--bg-surface-subtle))`,
                    color: showFingerColors ? rawFinger.color : 'var(--text-muted)',
                    border: `1px solid color-mix(in srgb, ${rawFinger.color} ${
                      showFingerColors ? '55%' : '25%'
                    }, transparent)`,
                  }
                : {
                    backgroundColor: 'transparent',
                    color: 'var(--text-muted)',
                    border: '1px dashed var(--border-subtle)',
                  }
            }
          >
            {rawFinger ? (
              <>
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: rawFinger.color }}
                />
                <span className="truncate">{rawFinger.shortLabel}</span>
              </>
            ) : (
              <span>+</span>
            )}
          </button>

          {/* Compact Finger Selector Popover above keycap */}
          {isPickerOpen && (
            <div
              className="absolute bottom-full left-1/2 z-50 mb-2 w-40 -translate-x-1/2 rounded-xl border p-1.5 shadow-2xl"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div className="space-y-0.5">
                {FINGERS.map((f) => {
                  const selected = assignedFingerId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        onSetColumnFinger(target, selected ? null : f.id);
                        setPickerTarget(null);
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-semibold transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                      style={
                        selected
                          ? {
                              backgroundColor: `color-mix(in srgb, ${f.color} 20%, transparent)`,
                              color: 'var(--text-primary)',
                            }
                          : { color: 'var(--text-secondary)' }
                      }
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: f.color }}
                      />
                      <span>{f.label}</span>
                    </button>
                  );
                })}
                {assignedFingerId && (
                  <button
                    type="button"
                    onClick={() => {
                      onSetColumnFinger(target, null);
                      setPickerTarget(null);
                    }}
                    className="mt-1 flex w-full cursor-pointer items-center gap-2 border-t px-2 pt-1.5 pb-1 text-left text-xs font-semibold text-rose-400 hover:opacity-80"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <X className="h-3 w-3" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const gridClass = showOffhand ? 'keybind-grid-10' : 'keybind-grid-9';

  return (
    <div
      className="sticky bottom-0 z-20 mt-3 rounded-xl border px-3 py-2.5 shadow-xl backdrop-blur-md"
      style={{
        backgroundColor: 'var(--mc-sticky-bg)',
        borderColor: 'var(--border-strong)',
      }}
    >
      <div className={gridClass}>
        {/* Left label + contextual Type action when recording */}
        <div className="flex items-center justify-between pr-1">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)',
                color: 'var(--accent)',
              }}
            >
              <Keyboard className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold leading-tight">Keybinds</div>
              {listeningTarget !== null && (
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-amber-400">Press key...</span>
                  <button
                    type="button"
                    data-keycap-control="true"
                    onClick={() =>
                      startTyping(
                        listeningTarget,
                        listeningTarget === 'offhand'
                          ? offhandKeybind
                          : keybinds[listeningTarget],
                      )
                    }
                    className="cursor-pointer rounded border px-1.5 py-0.5 text-[10px] font-bold"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    Type
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 9 Hotbar Keybind Cells aligned exactly with the 9-slot mc-hotbar-frame */}
        <div className="inline-grid grid-cols-9 gap-[2px] px-[6px]">
          {keybinds.map((val, idx) =>
            renderKeyCell(idx, val, `Slot ${idx + 1}`, idx, slotFingers[idx]),
          )}
        </div>

        {/* Offhand Keybind Cell */}
        {showOffhand && (
          <div className="inline-flex justify-center px-[6px]">
            {renderKeyCell('offhand', offhandKeybind, 'Offhand', 9, offhandFinger)}
          </div>
        )}
      </div>
    </div>
  );
}
