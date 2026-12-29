import { describe, expect, it } from 'vitest';
import { evaluateRowConflicts } from '../conflicts';
import { guessFingerForKeybind } from '../fingers';
import { MCPVP_KITS } from '../kits';
import {
  createDefaultState,
  createDuplicateRow,
  formatKeyboardEvent,
  formatMouseButton,
  formatWheelDirection,
  reorderKitRows,
  sanitizeState,
  swapKitSlots,
} from '../storage';
import type { FingerId, SameFingerRule } from '../types';

describe('CraftLab Keybinds state, duplicates & same-finger conflicts', () => {
  it('creates default state with all 10 mcpvp.club kits and 9 hotbar slots each', () => {
    const state = createDefaultState();
    expect(state.kitRows).toHaveLength(10);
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
      { rowId: 'sword', slotType: 'hotbar', index: 0 },
      { rowId: 'sword', slotType: 'hotbar', index: 4 },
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
      { rowId: 'mace', slotType: 'hotbar', index: 4 },
      { rowId: 'mace', slotType: 'offhand', index: 0 },
    );
    expect(swapped.hotbar[4]).toBe('totem_of_undying');
    expect(swapped.offhand).toBe('wind_charge');
  });

  it('prevents cross-kit slot swaps', () => {
    const state = createDefaultState();
    const maceLayout = state.layouts.mace;
    const result = swapKitSlots(
      maceLayout,
      { rowId: 'mace', slotType: 'hotbar', index: 0 },
      { rowId: 'cart', slotType: 'hotbar', index: 0 },
    );
    expect(result).toBe(maceLayout);
  });

  it('duplicates a kit directly below the source with an independent layout copy', () => {
    const state = createDefaultState();
    const next = createDuplicateRow(state, 'spear_mace');
    expect(next.kitRows).toHaveLength(11);

    const origIdx = next.kitRows.findIndex((r) => r.rowId === 'spear_mace');
    const dup = next.kitRows[origIdx + 1];
    expect(dup.baseKitId).toBe('spear_mace');
    expect(dup.isDuplicate).toBe(true);
    expect(dup.label).toBe('Spear Mace #2');
    expect(next.layouts[dup.rowId].hotbar).toEqual(next.layouts.spear_mace.hotbar);
    expect(next.layouts[dup.rowId]).not.toBe(next.layouts.spear_mace);
  });

  it('reorders kit rows cleanly before or after a target row', () => {
    const state = createDefaultState();
    const movedBefore = reorderKitRows(state.kitRows, 'cart', 'sword', 'before');
    expect(movedBefore[0].rowId).toBe('cart');
    expect(movedBefore[1].rowId).toBe('sword');

    const movedAfter = reorderKitRows(movedBefore, 'cart', 'axe', 'after');
    expect(movedAfter[0].rowId).toBe('sword');
    expect(movedAfter[1].rowId).toBe('axe');
    expect(movedAfter[2].rowId).toBe('cart');
  });

  it('detects color-coded Same-Finger Conflicts across single and multiple rules', () => {
    const state = createDefaultState();
    // Spear Mace default: [wind_charge(0), splash_strength(1), netherite_spear(2), ender_pearl(3), golden_apple(4), mace(5), cooked_beef(6), netherite_axe(7), shield(8)]
    const rules: SameFingerRule[] = [
      { id: 'r1', name: 'Pearl Catch', itemIds: ['wind_charge', 'ender_pearl'], color: '#ef4444' },
      { id: 'r2', name: 'Lunge Swap', itemIds: ['wind_charge', 'netherite_spear'], color: '#facc15' },
    ];

    // Put slots 0 (wind_charge), 2 (spear), and 3 (pearl) all on 'index'
    const clashingFingers: (FingerId | null)[] = [
      'index',
      'ring',
      'index',
      'index',
      'thumb',
      'mouse',
      'pinky',
      'ring',
      'pinky',
    ];
    const eval1 = evaluateRowConflicts(state.layouts.spear_mace, rules, clashingFingers, 'index', true);

    // Slot 0 (wind_charge) violates BOTH r1 (red) and r2 (yellow)
    expect(eval1.hotbarConflicts[0].map((c) => c.color)).toEqual(['#ef4444', '#facc15']);
    // Slot 2 (spear) violates r2 (yellow)
    expect(eval1.hotbarConflicts[2].map((c) => c.color)).toEqual(['#facc15']);
    // Slot 3 (pearl) violates r1 (red)
    expect(eval1.hotbarConflicts[3].map((c) => c.color)).toEqual(['#ef4444']);
    expect(eval1.violatedRuleIds).toHaveLength(2);

    // Move wind_charge (slot 0) to 'mouse' -> all conflicts resolve!
    const cleanFingers: (FingerId | null)[] = [
      'mouse',
      'ring',
      'middle',
      'index',
      'thumb',
      'mouse',
      'pinky',
      'ring',
      'pinky',
    ];
    const eval2 = evaluateRowConflicts(state.layouts.spear_mace, rules, cleanFingers, 'index', true);
    expect(eval2.violatedRuleIds).toHaveLength(0);
    expect(eval2.hotbarConflicts.every((arr) => arr.length === 0)).toBe(true);
  });

  it('handles 3-item Cart combos without falsely flagging two TNT Minecarts on the same finger', () => {
    const state = createDefaultState();
    // Cart default: [netherite_sword(0), ender_pearl(1), golden_apple(2), flame_bow(3), oak_log(4), cobweb(5), rail(6), tnt_minecart(7), tnt_minecart(8)]
    const rules: SameFingerRule[] = [
      { id: 'cart_rule', name: 'Insta-Cart', itemIds: ['flame_bow', 'rail', 'tnt_minecart'], color: '#ef4444' },
    ];

    // Both tnt_minecarts (slots 7 & 8) share 'mouse', while bow is 'ring' and rail is 'index' -> NO conflict!
    const fingersOk: (FingerId | null)[] = [
      'ring',
      'thumb',
      'pinky',
      'ring',
      'pinky',
      'thumb',
      'index',
      'mouse',
      'mouse',
    ];
    const ok = evaluateRowConflicts(state.layouts.cart, rules, fingersOk, 'index', true);
    expect(ok.violatedRuleIds).toHaveLength(0);

    // Now put rail (slot 6) on 'ring' (same finger as flame_bow slot 3) -> conflict on slots 3 and 6!
    const fingersClash: (FingerId | null)[] = [
      'ring',
      'thumb',
      'pinky',
      'ring',
      'pinky',
      'thumb',
      'ring',
      'mouse',
      'mouse',
    ];
    const clash = evaluateRowConflicts(state.layouts.cart, rules, fingersClash, 'index', true);
    expect(clash.violatedRuleIds).toEqual(['cart_rule']);
    expect(clash.hotbarConflicts[3]).toHaveLength(1);
    expect(clash.hotbarConflicts[6]).toHaveLength(1);
    expect(clash.hotbarConflicts[7]).toHaveLength(0);
  });

  it('migrates legacy v2 state (kitOrder/hiddenKitIds) cleanly into kitRows/hiddenRowIds/sameFingerRules', () => {
    const legacy = {
      version: 2,
      keybinds: ['1', '2', '3', '4', 'R', 'V', 'C', 'MB4', 'MB5'],
      offhandKeybind: 'F',
      showOffhand: true,
      kitOrder: ['cart', 'spear_mace', 'sword'],
      hiddenKitIds: ['sword'],
    };
    const migrated = sanitizeState(legacy);
    expect(migrated.kitRows[0].rowId).toBe('cart');
    expect(migrated.kitRows[1].rowId).toBe('spear_mace');
    expect(migrated.kitRows).toHaveLength(10);
    expect(migrated.hiddenRowIds).toEqual(['sword']);
    expect(migrated.sameFingerRules).toEqual({});
  });

  it('formats keyboard, mouse button, wheel, and auto-guesses fingers cleanly', () => {
    expect(formatKeyboardEvent({ code: 'Digit5', key: '5' })).toBe('5');
    expect(formatKeyboardEvent({ code: 'KeyR', key: 'r' })).toBe('R');
    expect(formatKeyboardEvent({ code: 'CapsLock', key: 'CapsLock' })).toBe('CAPS');
    expect(formatKeyboardEvent({ code: 'Escape', key: 'Escape' })).toBeNull();
    expect(formatMouseButton(3)).toBe('MB4');
    expect(formatMouseButton(4)).toBe('MB5');
    expect(formatWheelDirection(-100)).toBe('MWU');

    expect(guessFingerForKeybind('1')).toBe('ring');
    expect(guessFingerForKeybind('3')).toBe('middle');
    expect(guessFingerForKeybind('R')).toBe('index');
    expect(guessFingerForKeybind('C')).toBe('thumb');
    expect(guessFingerForKeybind('TAB')).toBe('pinky');
    expect(guessFingerForKeybind('MB4')).toBe('mouse');
  });
});
