import { describe, expect, it } from 'vitest';
import { guessFingerForKeybind } from '../fingers';
import { MCPVP_KITS } from '../kits';
import {
  createDefaultState,
  formatKeyboardEvent,
  formatMouseButton,
  formatWheelDirection,
  sanitizeState,
  swapKitSlots,
} from '../storage';

describe('MC Toolkit Keybinds state & utilities', () => {
  it('creates default state with all 10 mcpvp.club kits and 9 hotbar slots each', () => {
    const state = createDefaultState();
    expect(state.kitOrder).toHaveLength(10);
    expect(state.keybinds).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    expect(state.offhandKeybind).toBe('F');
    expect(state.showOffhand).toBe(true);

    for (const kit of MCPVP_KITS) {
      expect(state.layouts[kit.id].hotbar).toHaveLength(9);
    }
  });

  it('swaps occupied and empty slots within a kit without losing or duplicating items', () => {
    const state = createDefaultState();
    const swordLayout = state.layouts.sword;
    expect(swordLayout.hotbar[0]).toBe('diamond_sword');
    expect(swordLayout.hotbar[4]).toBeNull();

    const moved = swapKitSlots(
      swordLayout,
      { kitId: 'sword', slotType: 'hotbar', index: 0 },
      { kitId: 'sword', slotType: 'hotbar', index: 4 },
    );
    expect(moved.hotbar[0]).toBeNull();
    expect(moved.hotbar[4]).toBe('diamond_sword');
  });

  it('swaps items between hotbar and offhand within the same kit', () => {
    const state = createDefaultState();
    const maceLayout = state.layouts.mace;
    expect(maceLayout.hotbar[4]).toBe('wind_charge');
    expect(maceLayout.offhand).toBe('totem_of_undying');

    const swapped = swapKitSlots(
      maceLayout,
      { kitId: 'mace', slotType: 'hotbar', index: 4 },
      { kitId: 'mace', slotType: 'offhand', index: 0 },
    );
    expect(swapped.hotbar[4]).toBe('totem_of_undying');
    expect(swapped.offhand).toBe('wind_charge');
  });

  it('prevents cross-kit slot swaps', () => {
    const state = createDefaultState();
    const maceLayout = state.layouts.mace;
    const result = swapKitSlots(
      maceLayout,
      { kitId: 'mace', slotType: 'hotbar', index: 0 },
      { kitId: 'cart', slotType: 'hotbar', index: 0 },
    );
    expect(result).toBe(maceLayout);
  });

  it('sanitizes persisted state and restores locked kit pools if corrupted', () => {
    const state = createDefaultState();
    const validMod = {
      ...state,
      keybinds: ['1', '2', '3', '4', 'R', 'V', 'C', 'MB4', 'MB5'],
      offhandKeybind: 'Q',
      hiddenKitIds: ['sword'],
      layouts: {
        ...state.layouts,
        // Corrupted item pool for cart should fall back to default
        cart: { hotbar: Array(9).fill('diamond_sword'), offhand: null },
      },
    };

    const sanitized = sanitizeState(validMod);
    expect(sanitized.keybinds[7]).toBe('MB4');
    expect(sanitized.offhandKeybind).toBe('Q');
    expect(sanitized.hiddenKitIds).toEqual(['sword']);
    expect(sanitized.layouts.cart.hotbar).toContain('tnt_minecart');
  });

  it('formats keyboard, mouse button, and wheel inputs cleanly', () => {
    expect(formatKeyboardEvent({ code: 'Digit5', key: '5' })).toBe('5');
    expect(formatKeyboardEvent({ code: 'KeyR', key: 'r' })).toBe('R');
    expect(formatKeyboardEvent({ code: 'CapsLock', key: 'CapsLock' })).toBe('CAPS');
    expect(formatKeyboardEvent({ code: 'Backquote', key: '`' })).toBe('`');
    expect(formatKeyboardEvent({ code: 'Escape', key: 'Escape' })).toBeNull();

    expect(formatMouseButton(3)).toBe('MB4');
    expect(formatMouseButton(4)).toBe('MB5');
    expect(formatMouseButton(1)).toBe('MMB');

    expect(formatWheelDirection(-100)).toBe('MWU');
    expect(formatWheelDirection(100)).toBe('MWD');
    expect(formatWheelDirection(0)).toBeNull();
  });

  it('auto-guesses fingers cleanly for keyboard, thumb, pinky, and mouse binds', () => {
    expect(guessFingerForKeybind('1')).toBe('ring');
    expect(guessFingerForKeybind('2')).toBe('ring');
    expect(guessFingerForKeybind('3')).toBe('middle');
    expect(guessFingerForKeybind('4')).toBe('index');
    expect(guessFingerForKeybind('R')).toBe('index');
    expect(guessFingerForKeybind('F')).toBe('index');
    expect(guessFingerForKeybind('C')).toBe('thumb');
    expect(guessFingerForKeybind('V')).toBe('thumb');
    expect(guessFingerForKeybind('TAB')).toBe('pinky');
    expect(guessFingerForKeybind('CAPS')).toBe('pinky');
    expect(guessFingerForKeybind('MB4')).toBe('mouse');
    expect(guessFingerForKeybind('MB5')).toBe('mouse');
    expect(guessFingerForKeybind('MWU')).toBe('mouse');
  });

  it('migrates legacy saved state without finger fields and filters invalid finger ids', () => {
    const legacy = {
      version: 2,
      keybinds: ['1', '2', '3', '4', 'R', 'V', 'C', 'MB4', 'MB5'],
      offhandKeybind: 'F',
      showOffhand: true,
    };
    const migrated = sanitizeState(legacy);
    expect(migrated.slotFingers).toEqual(Array(9).fill(null));
    expect(migrated.offhandFinger).toBeNull();
    expect(migrated.showFingerColors).toBe(true);

    const withInvalid = sanitizeState({
      ...migrated,
      slotFingers: ['pinky', 'invalid_finger', 'middle', null, 'index', 'thumb', 'mouse', null, null],
      offhandFinger: 'index',
    });
    expect(withInvalid.slotFingers[0]).toBe('pinky');
    expect(withInvalid.slotFingers[1]).toBeNull();
    expect(withInvalid.slotFingers[6]).toBe('mouse');
    expect(withInvalid.offhandFinger).toBe('index');
  });
});
