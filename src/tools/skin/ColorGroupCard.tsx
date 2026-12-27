import { ArrowRight, ChevronDown, RotateCcw } from 'lucide-react';
import { isGroupEdited } from './colorEngine';
import type { ColorCluster, GroupEdit, PartMask } from './types';

interface ColorGroupCardProps {
  cluster: ColorCluster;
  edit: GroupEdit;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onHover: (clusterId: number | null) => void;
  onChangeEdit: (next: GroupEdit, recordHistory?: boolean) => void;
  onCommitEdit: () => void;
  onReset: () => void;
}

const QUICK_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Red', hex: '#dc2626' },
  { name: 'Orange', hex: '#ea580c' },
  { name: 'Gold', hex: '#d97706' },
  { name: 'Yellow', hex: '#eab308' },
  { name: 'Lime', hex: '#65a30d' },
  { name: 'Green', hex: '#16a34a' },
  { name: 'Teal', hex: '#0d9488' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Blue', hex: '#2563eb' },
  { name: 'Indigo', hex: '#4f46e5' },
  { name: 'Purple', hex: '#9333ea' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Brown', hex: '#7c4a2d' },
  { name: 'White', hex: '#f4f4f4' },
  { name: 'Gray', hex: '#8e8e8e' },
  { name: 'Black', hex: '#1e1e1e' },
];

const PART_TOGGLES: { key: keyof PartMask; label: string }[] = [
  { key: 'head', label: 'Head' },
  { key: 'torso', label: 'Torso' },
  { key: 'arms', label: 'Arms' },
  { key: 'legs', label: 'Legs' },
  { key: 'outerLayer', label: 'Outer' },
];

export function ColorGroupCard({
  cluster,
  edit,
  isExpanded,
  onToggleExpand,
  onHover,
  onChangeEdit,
  onCommitEdit,
  onReset,
}: ColorGroupCardProps) {
  const edited = isGroupEdited(cluster, edit);

  const togglePart = (key: keyof PartMask) => {
    onChangeEdit(
      {
        ...edit,
        partMask: {
          ...edit.partMask,
          [key]: !edit.partMask[key],
        },
      },
      true,
    );
  };

  return (
    <div
      id={`skin-group-${cluster.id}`}
      onMouseEnter={() => onHover(cluster.id)}
      onMouseLeave={() => onHover(null)}
      className="overflow-hidden rounded-xl border transition-all"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: isExpanded
          ? 'var(--accent)'
          : edited
            ? 'color-mix(in srgb, var(--accent) 45%, var(--border-subtle))'
            : 'var(--border-subtle)',
      }}
    >
      {/* Header Row */}
      <button
        type="button"
        onClick={onToggleExpand}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-black/5 dark:hover:bg-white/5"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {/* Original 3-shade ramp swatch */}
          <div
            className="flex h-7 w-9 shrink-0 overflow-hidden rounded-md border shadow-xs"
            style={{ borderColor: 'var(--border-strong)' }}
            title={`Original shades: ${cluster.shadeHexes.join(' / ')}`}
          >
            {cluster.shadeHexes.map((hex, i) => (
              <div key={i} className="h-full flex-1" style={{ backgroundColor: hex }} />
            ))}
          </div>

          {edited && (
            <>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
              <div
                className="h-7 w-7 shrink-0 rounded-md border shadow-xs"
                style={{
                  backgroundColor: edit.targetHex,
                  borderColor: 'var(--border-strong)',
                }}
              />
            </>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-bold">{cluster.name}</span>
              {edited && (
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                  title="Edited"
                />
              )}
            </div>
          </div>
        </div>

        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
          style={{ color: 'var(--text-muted)' }}
        />
      </button>

      {/* Expanded Editor Controls */}
      {isExpanded && (
        <div
          className="space-y-3 border-t px-3 py-3"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'color-mix(in srgb, var(--bg-surface-subtle) 55%, var(--bg-surface))',
          }}
        >
          {/* Target Color Picker + Reset */}
          <div className="flex items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="color"
                value={edit.targetHex}
                onChange={(e) =>
                  onChangeEdit(
                    { ...edit, targetHex: e.target.value, hueShift: 0 },
                    false,
                  )
                }
                onBlur={onCommitEdit}
                aria-label={`Pick target color for ${cluster.name}`}
                className="h-7 w-9 cursor-pointer rounded border bg-transparent p-0.5"
                style={{ borderColor: 'var(--border-strong)' }}
              />
              <span className="font-mono-key text-xs font-semibold uppercase">
                {edit.targetHex}
              </span>
            </label>

            {edited && (
              <button
                type="button"
                onClick={onReset}
                className="flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Quick Color Swatches (incl. White & Black) */}
          <div className="grid grid-cols-8 gap-1.5">
            {QUICK_SWATCHES.map((sw) => {
              const selected = edit.targetHex.toLowerCase() === sw.hex.toLowerCase();
              return (
                <button
                  key={sw.name}
                  type="button"
                  title={sw.name}
                  aria-label={`Recolor ${cluster.name} to ${sw.name}`}
                  onClick={() =>
                    onChangeEdit(
                      {
                        ...edit,
                        targetHex: sw.hex,
                        hueShift: 0,
                        saturation: 1,
                        brightness: 0,
                      },
                      true,
                    )
                  }
                  className="h-6 w-full cursor-pointer rounded-md border transition-transform hover:scale-110"
                  style={{
                    backgroundColor: sw.hex,
                    borderColor: selected ? 'var(--accent)' : 'var(--border-strong)',
                    boxShadow: selected ? '0 0 0 2px var(--accent)' : undefined,
                  }}
                />
              );
            })}
          </div>

          {/* Fine-Tune Sliders */}
          <div className="space-y-2 pt-1">
            <div>
              <div className="mb-0.5 flex justify-between text-[11px]">
                <span style={{ color: 'var(--text-secondary)' }}>Hue Shift</span>
                <span className="font-mono-key font-semibold">
                  {edit.hueShift > 0 ? `+${edit.hueShift}°` : `${edit.hueShift}°`}
                </span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={edit.hueShift}
                onChange={(e) =>
                  onChangeEdit({ ...edit, hueShift: Number(e.target.value) }, false)
                }
                onPointerUp={onCommitEdit}
                onKeyUp={onCommitEdit}
                aria-label={`Hue shift for ${cluster.name}`}
                className="h-1.5 w-full cursor-pointer accent-emerald-500"
              />
            </div>

            <div>
              <div className="mb-0.5 flex justify-between text-[11px]">
                <span style={{ color: 'var(--text-secondary)' }}>Saturation</span>
                <span className="font-mono-key font-semibold">
                  {Math.round(edit.saturation * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={2}
                value={Math.round(edit.saturation * 100)}
                onChange={(e) =>
                  onChangeEdit({ ...edit, saturation: Number(e.target.value) / 100 }, false)
                }
                onPointerUp={onCommitEdit}
                onKeyUp={onCommitEdit}
                aria-label={`Saturation for ${cluster.name}`}
                className="h-1.5 w-full cursor-pointer accent-emerald-500"
              />
            </div>

            <div>
              <div className="mb-0.5 flex justify-between text-[11px]">
                <span style={{ color: 'var(--text-secondary)' }}>Brightness</span>
                <span className="font-mono-key font-semibold">
                  {edit.brightness > 0
                    ? `+${Math.round(edit.brightness * 100)}%`
                    : `${Math.round(edit.brightness * 100)}%`}
                </span>
              </div>
              <input
                type="range"
                min={-45}
                max={45}
                step={1}
                value={Math.round(edit.brightness * 100)}
                onChange={(e) =>
                  onChangeEdit({ ...edit, brightness: Number(e.target.value) / 100 }, false)
                }
                onPointerUp={onCommitEdit}
                onKeyUp={onCommitEdit}
                aria-label={`Brightness for ${cluster.name}`}
                className="h-1.5 w-full cursor-pointer accent-emerald-500"
              />
            </div>
          </div>

          {/* Body-Part Scope Toggles */}
          <div className="flex flex-wrap gap-1 pt-1">
            {PART_TOGGLES.map((pt) => {
              const on = edit.partMask[pt.key];
              return (
                <button
                  key={pt.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => togglePart(pt.key)}
                  className="cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors"
                  style={
                    on
                      ? {
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)',
                          color: 'var(--accent)',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                          textDecoration: 'line-through',
                        }
                  }
                >
                  {pt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
