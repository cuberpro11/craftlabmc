import { useEffect, useMemo, useState } from 'react';
import { Plus, Sparkles, Trash2, X } from 'lucide-react';
import {
  CONFLICT_COLORS,
  getNextConflictColor,
  getUniqueKitItems,
  KIT_CONFLICT_PRESETS,
} from './conflicts';
import { ITEMS } from './items';
import { KITS_BY_ID } from './kits';
import type { SameFingerRule } from './types';

interface SameFingerRulesModalProps {
  baseKitId: string;
  rules: SameFingerRule[];
  onSaveRules: (baseKitId: string, nextRules: SameFingerRule[]) => void;
  onClose: () => void;
}

export function SameFingerRulesModal({
  baseKitId,
  rules,
  onSaveRules,
  onClose,
}: SameFingerRulesModalProps) {
  const kit = KITS_BY_ID[baseKitId];
  const kitItems = useMemo(() => getUniqueKitItems(baseKitId), [baseKitId]);
  const presets = KIT_CONFLICT_PRESETS[baseKitId] ?? [];

  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [ruleName, setRuleName] = useState('');
  const [ruleColor, setRuleColor] = useState(() => getNextConflictColor(rules));

  // Keep default color updated as rules are added/removed
  useEffect(() => {
    setRuleColor(getNextConflictColor(rules));
  }, [rules]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  if (!kit) return null;

  const kitIcon = ITEMS[kit.iconItemId];

  const toggleItem = (itemId: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  };

  const handleAddRule = () => {
    if (selectedItemIds.length < 2) return;
    const autoName = selectedItemIds
      .map((id) => ITEMS[id]?.name.split(' (')[0] ?? id)
      .join(' + ');
    const nextRule: SameFingerRule = {
      id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: ruleName.trim() || autoName,
      itemIds: selectedItemIds,
      color: ruleColor,
    };
    onSaveRules(baseKitId, [...rules, nextRule]);
    setSelectedItemIds([]);
    setRuleName('');
  };

  const handleAddPreset = (name: string, itemIds: string[]) => {
    const nextRule: SameFingerRule = {
      id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      itemIds,
      color: getNextConflictColor(rules),
    };
    onSaveRules(baseKitId, [...rules, nextRule]);
  };

  const handleDeleteRule = (ruleId: string) => {
    onSaveRules(
      baseKitId,
      rules.filter((r) => r.id !== ruleId),
    );
  };

  const handleCycleRuleColor = (ruleId: string) => {
    onSaveRules(
      baseKitId,
      rules.map((r) => {
        if (r.id !== ruleId) return r;
        const curIdx = CONFLICT_COLORS.findIndex(
          (c) => c.hex.toLowerCase() === r.color.toLowerCase(),
        );
        const nextHex = CONFLICT_COLORS[(curIdx + 1) % CONFLICT_COLORS.length].hex;
        return { ...r, color: nextHex };
      }),
    );
  };

  const isPresetAlreadyAdded = (presetItems: string[]) => {
    const sortedPreset = [...presetItems].sort().join('|');
    return rules.some((r) => [...r.itemIds].sort().join('|') === sortedPreset);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${kit.name} Same-Finger Conflicts`}
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5">
            {kitIcon && (
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg border"
                style={{
                  backgroundColor: `color-mix(in srgb, ${kit.accent} 16%, var(--bg-surface-subtle))`,
                  borderColor: `color-mix(in srgb, ${kit.accent} 40%, transparent)`,
                }}
              >
                <img src={kitIcon.texture} alt="" className="pixelated h-5 w-5" />
              </div>
            )}
            <div>
              <h2 className="text-sm font-bold leading-tight">
                {kit.name} — Same-Finger Conflicts
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Applies to {kit.name} and all duplicates
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="cursor-pointer rounded-lg p-1.5 hover:bg-black/10 dark:hover:bg-white/10"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="space-y-5 overflow-y-auto px-5 py-4">
          {/* Quick 1-Click PvP Combo Presets */}
          {presets.length > 0 && (
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold">
                <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                <span>Quick Combos</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((preset) => {
                  const exists = isPresetAlreadyAdded(preset.itemIds);
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      disabled={exists}
                      onClick={() => handleAddPreset(preset.name, preset.itemIds)}
                      className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-default disabled:opacity-45"
                      style={{
                        backgroundColor: 'var(--bg-surface-subtle)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span className="flex items-center gap-0.5">
                        {preset.itemIds.map((id) =>
                          ITEMS[id] ? (
                            <img
                              key={id}
                              src={ITEMS[id].texture}
                              alt=""
                              className="pixelated h-4 w-4"
                            />
                          ) : null,
                        )}
                      </span>
                      <span>{preset.name}</span>
                      {!exists && <Plus className="h-3 w-3 opacity-60" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add Custom Rule Builder */}
          <div
            className="rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="mb-2.5 text-xs font-bold">
              New Rule — Pick 2+ items that must use different fingers
            </div>

            {/* Selectable Kit Items Grid */}
            <div className="mb-3 flex flex-wrap gap-1.5">
              {kitItems.map((itemId) => {
                const item = ITEMS[itemId];
                if (!item) return null;
                const selected = selectedItemIds.includes(itemId);
                return (
                  <button
                    key={itemId}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleItem(itemId)}
                    title={item.name}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-semibold transition-all"
                    style={
                      selected
                        ? {
                            backgroundColor: `color-mix(in srgb, ${ruleColor} 22%, var(--bg-surface))`,
                            borderColor: ruleColor,
                            color: 'var(--text-primary)',
                            boxShadow: `0 0 0 1px ${ruleColor}`,
                          }
                        : {
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }
                    }
                  >
                    <img src={item.texture} alt="" className="pixelated h-5 w-5" />
                    <span>{item.name.split(' (')[0]}</span>
                  </button>
                );
              })}
            </div>

            {/* Rule Name + X Color Picker + Add Button */}
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={ruleName}
                maxLength={40}
                placeholder="Rule name (e.g. Pearl Catch)"
                onChange={(e) => setRuleName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && selectedItemIds.length >= 2) {
                    e.preventDefault();
                    handleAddRule();
                  }
                }}
                className="min-w-[160px] flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              />

              <div className="flex items-center gap-1">
                {CONFLICT_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={`${c.name} X`}
                    aria-label={`${c.name} X color`}
                    onClick={() => setRuleColor(c.hex)}
                    className="h-5 w-5 cursor-pointer rounded-full border transition-transform hover:scale-110"
                    style={{
                      backgroundColor: c.hex,
                      borderColor: ruleColor === c.hex ? '#ffffff' : 'rgba(0,0,0,0.4)',
                      boxShadow: ruleColor === c.hex ? `0 0 0 2px ${c.hex}` : undefined,
                    }}
                  />
                ))}
              </div>

              <button
                type="button"
                disabled={selectedItemIds.length < 2}
                onClick={handleAddRule}
                className="flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>

          {/* Active Rules List */}
          <div>
            <div className="mb-2 text-xs font-bold">
              Active Rules ({rules.length})
            </div>

            {rules.length === 0 ? (
              <div
                className="rounded-xl border border-dashed py-6 text-center text-xs"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                No rules yet. Pick 2+ items above or click a quick combo.
              </div>
            ) : (
              <div className="space-y-2">
                {rules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                    style={{
                      backgroundColor: 'var(--bg-surface-subtle)',
                      borderColor: `color-mix(in srgb, ${rule.color} 45%, var(--border-subtle))`,
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {/* Clickable X color badge to cycle color */}
                      <button
                        type="button"
                        onClick={() => handleCycleRuleColor(rule.id)}
                        title="Click to change X color"
                        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border font-black text-sm transition-transform hover:scale-105"
                        style={{
                          backgroundColor: `color-mix(in srgb, ${rule.color} 20%, var(--bg-surface))`,
                          borderColor: rule.color,
                          color: rule.color,
                        }}
                      >
                        ✕
                      </button>

                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold">{rule.name}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {rule.itemIds.map((id) => {
                            const item = ITEMS[id];
                            if (!item) return null;
                            return (
                              <span
                                key={id}
                                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                <img src={item.texture} alt="" className="pixelated h-3.5 w-3.5" />
                                <span>{item.name.split(' (')[0]}</span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteRule(rule.id)}
                      title="Delete rule"
                      aria-label={`Delete rule ${rule.name}`}
                      className="cursor-pointer rounded-lg p-1.5 text-rose-400 hover:bg-black/10 dark:hover:bg-white/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
