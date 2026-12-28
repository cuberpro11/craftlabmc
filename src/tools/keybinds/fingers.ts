import type { FingerId, FingerMeta } from './types';

export const FINGERS: FingerMeta[] = [
  { id: 'pinky', label: 'Pinky', shortLabel: 'Pinky', color: '#a855f7' },
  { id: 'ring', label: 'Ring', shortLabel: 'Ring', color: '#3b82f6' },
  { id: 'middle', label: 'Middle', shortLabel: 'Mid', color: '#22c55e' },
  { id: 'index', label: 'Index', shortLabel: 'Index', color: '#f59e0b' },
  { id: 'thumb', label: 'Thumb', shortLabel: 'Thumb', color: '#f43f5e' },
  { id: 'mouse', label: 'Mouse', shortLabel: 'Mouse', color: '#06b6d4' },
];

export const FINGERS_BY_ID: Record<FingerId, FingerMeta> = Object.fromEntries(
  FINGERS.map((f) => [f.id, f]),
) as Record<FingerId, FingerMeta>;

export function isValidFingerId(value: unknown): value is FingerId {
  return typeof value === 'string' && value in FINGERS_BY_ID;
}

/**
 * Suggests a sensible default finger for common Minecraft PvP keybinds.
 */
export function guessFingerForKeybind(label: string): FingerId | null {
  const key = label.trim().toUpperCase();
  if (!key) return null;

  // Mouse buttons & scroll wheel
  if (
    key === 'MB4' ||
    key === 'MB5' ||
    key === 'MMB' ||
    key === 'LMB' ||
    key === 'RMB' ||
    key === 'MWU' ||
    key === 'MWD' ||
    /^MB\d+$/.test(key) ||
    /^M\d+$/.test(key)
  ) {
    return 'mouse';
  }

  // Left Pinky keys
  if (
    key === '`' ||
    key === 'TAB' ||
    key === 'CAPS' ||
    key === 'LSHF' ||
    key === 'SHIFT' ||
    key === 'LCTL' ||
    key === 'CTRL' ||
    key === 'Z'
  ) {
    return 'pinky';
  }

  // Left Ring finger keys
  if (key === '1' || key === '2' || key === 'Q' || key === 'A') {
    return 'ring';
  }

  // Left Middle finger keys
  if (key === '3' || key === 'W') {
    return 'middle';
  }

  // Left Index finger keys
  if (
    key === '4' ||
    key === '5' ||
    key === '6' ||
    key === '7' ||
    key === '8' ||
    key === '9' ||
    key === 'E' ||
    key === 'R' ||
    key === 'T' ||
    key === 'F' ||
    key === 'G' ||
    key === 'D' ||
    key === 'Y' ||
    key === 'H'
  ) {
    return 'index';
  }

  // Left Thumb keys
  if (
    key === 'X' ||
    key === 'C' ||
    key === 'V' ||
    key === 'B' ||
    key === 'N' ||
    key === 'LALT' ||
    key === 'ALT' ||
    key === 'SPC' ||
    key === 'SPACE'
  ) {
    return 'thumb';
  }

  return null;
}
