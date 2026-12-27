import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pencil, RotateCcw } from 'lucide-react';
import { formatKeyboardEvent, formatMouseButton, formatWheelDirection } from './storage';

interface KeybindsRowProps {
  keybinds: string[];
  offhandKeybind: string;
  showOffhand: boolean;
  hoveredColIndex: number | null;
  onChangeKeybind: (index: number | 'offhand', value: string) => void;
  onResetKeybinds: () => void;
}

type KeyTarget = number | 'offhand';

export function KeybindsRow({
  keybinds,
  offhandKeybind,
  showOffhand,
  hoveredColIndex,
  onChangeKeybind,
  onResetKeybinds,
}: KeybindsRowProps) {
  const [listeningTarget, setListeningTarget] = useState<KeyTarget | null>(null);
  const [typingTarget, setTypingTarget] = useState<KeyTarget | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus inline input when entering direct-type mode
  useEffect(() => {
    if (typingTarget !== null) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [typingTarget]);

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
      // Allow clicking pencil edit button or another keycap without binding LMB accidentally,
      // while capturing MB4/MB5/MMB/RMB anywhere immediately!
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

  const renderKeyCell = (target: KeyTarget, value: string, slotLabel: string, colIdx: number) => {
    const isListening = listeningTarget === target;
    const isTyping = typingTarget === target;
    const isColHovered = hoveredColIndex === colIdx;

    return (
      <div key={String(target)} className="relative flex w-[58px] flex-col items-center">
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
          <div className="group/key relative w-[56px]">
            <button
              type="button"
              data-keycap-control="true"
              onClick={() => {
                setTypingTarget(null);
                setListeningTarget((prev) => (prev === target ? null : target));
              }}
              onDoubleClick={() => startTyping(target, value)}
              title={
                isListening
                  ? 'Press any key, mouse button (MB4/MB5/MMB), or scroll wheel. Esc to cancel.'
                  : 'Click to press any key/mouse button, or click pencil to type manually'
              }
              className={`mc-keycap font-mono-key flex h-10 w-full cursor-pointer items-center justify-center rounded-md px-1 text-xs font-bold tracking-tight ${
                isListening ? 'mc-keycap-listening' : ''
              } ${isColHovered ? 'mc-keycap-col-active' : ''}`}
              style={{ color: isListening ? '#facc15' : 'var(--text-primary)' }}
            >
              <span className="truncate">{isListening ? '...' : value}</span>
            </button>

            <button
              type="button"
              data-keycap-control="true"
              onClick={(e) => {
                e.stopPropagation();
                startTyping(target, value);
              }}
              title={`Type custom label for ${slotLabel}`}
              aria-label={`Type custom keybind for ${slotLabel}`}
              className="absolute -top-1.5 -right-1.5 flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border opacity-0 shadow-sm transition-opacity group-hover/key:opacity-100 focus:opacity-100"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-secondary)',
              }}
            >
              <Pencil className="h-2.5 w-2.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  const gridClass = showOffhand ? 'keybind-grid-10' : 'keybind-grid-9';

  return (
    <div
      className="sticky bottom-0 z-20 mt-3 rounded-xl border px-3 py-3 shadow-xl backdrop-blur-md"
      style={{
        backgroundColor: 'var(--mc-sticky-bg)',
        borderColor: 'var(--border-strong)',
      }}
    >
      <div className={gridClass}>
        {/* Left label + reset keys */}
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
                <div className="text-[11px] font-semibold text-amber-400">
                  Press key or mouse...
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onResetKeybinds}
            title="Reset keybinds to 1-9 and F"
            aria-label="Reset keybinds"
            className="cursor-pointer rounded-md p-1.5 transition-colors hover:bg-black/10 dark:hover:bg-white/10"
            style={{ color: 'var(--text-secondary)' }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 9 Hotbar Keybind Cells aligned exactly with the 9-slot mc-hotbar-frame */}
        <div className="inline-grid grid-cols-9 gap-[2px] px-[6px]">
          {keybinds.map((val, idx) => renderKeyCell(idx, val, `Slot ${idx + 1}`, idx))}
        </div>

        {/* Offhand Keybind Cell */}
        {showOffhand && (
          <div className="inline-flex justify-center px-[6px]">
            {renderKeyCell('offhand', offhandKeybind, 'Offhand', 9)}
          </div>
        )}
      </div>
    </div>
  );
}
