import type { ActiveSlotNumber, Item, UserSettings } from '../types';
import { getDecayProgress } from './decay';

export type ActiveSlotsTuple = [Item | null, Item | null, Item | null];

/**
 * Enforces spatial constancy: Active items stay pinned to their exact
 * slot (1, 2, or 3). Completing Slot 1 leaves Slot 1 open rather than
 * shifting Slots 2 and 3 upward.
 */
export function getActiveSlots(items: Item[]): ActiveSlotsTuple {
  const slots: ActiveSlotsTuple = [null, null, null];
  for (const item of items) {
    if (item.status === 'active' && item.activeSlot !== null) {
      const idx = item.activeSlot - 1;
      if (idx >= 0 && idx < 3 && slots[idx] === null) {
        slots[idx] = item;
      }
    }
  }
  return slots;
}

export function findFirstOpenSlot(items: Item[]): ActiveSlotNumber | null {
  const slots = getActiveSlots(items);
  if (!slots[0]) return 1;
  if (!slots[1]) return 2;
  if (!slots[2]) return 3;
  return null;
}

/**
 * Promotes an item into a specific Active slot (1, 2, or 3).
 * If another item currently occupies that slot, it steps back to the Pile
 * with bounceCount incremented.
 */
export function promoteToSlot(
  items: Item[],
  itemId: string,
  targetSlot: ActiveSlotNumber,
  now: Date = new Date()
): Item[] {
  const nowIso = now.toISOString();
  const target = items.find((i) => i.id === itemId);
  const targetWorkspaceId = target?.workspaceId;

  return items.map((item) => {
    if (item.id === itemId) {
      return {
        ...item,
        status: 'active',
        activeSlot: targetSlot,
        lastTouchedAt: nowIso,
        compostedAt: null,
        completedAt: null,
      };
    }
    if (
      item.status === 'active' &&
      item.activeSlot === targetSlot &&
      (!targetWorkspaceId || item.workspaceId === targetWorkspaceId)
    ) {
      return {
        ...item,
        status: 'pile',
        activeSlot: null,
        lastTouchedAt: nowIso,
        bounceCount: item.bounceCount + 1,
      };
    }
    return item;
  });
}

/**
 * Sorts soft Pile items so fresher items float near the top and aging items
 * gently drift toward the bottom.
 */
export function getSortedPileItems(
  items: Item[],
  settings: UserSettings,
  now: Date = new Date()
): Item[] {
  return items
    .filter((item) => item.status === 'pile' && item.kind === 'soft')
    .sort((a, b) => {
      const progA = getDecayProgress(a, settings, now);
      const progB = getDecayProgress(b, settings, now);
      if (Math.abs(progA - progB) > 0.01) return progA - progB;
      return new Date(b.lastTouchedAt).getTime() - new Date(a.lastTouchedAt).getTime();
    });
}

/**
 * Returns true when a soft item is still a bare quick-capture (no breadcrumb and no notes).
 */
export function isThinItem(item: Item): boolean {
  if (item.kind !== 'soft') return false;
  const hasBreadcrumb = Boolean(item.breadcrumb && item.breadcrumb.trim().length > 0);
  const hasNotes = Boolean(item.notes && item.notes.trim().length > 0);
  return !hasBreadcrumb && !hasNotes;
}

/**
 * Identifies under-specified soft items that have been bounced or left unshaped
 * long enough that a calm 2-minute refinement prompt can unlock them.
 */
export function needsShaping(
  item: Item,
  settings: UserSettings,
  now: Date = new Date()
): boolean {
  if (!isThinItem(item)) return false;
  if (item.status !== 'pile' && item.status !== 'active') return false;
  return item.bounceCount >= 2 || getDecayProgress(item, settings, now) >= 0.45;
}

export type PickOneFilterMode = 'any' | 'low' | 'shape';

/**
 * "Just Hand Me One" choice-overload bypass selector.
 * Supports three modes:
 * - 'any': any soft item in The Pile
 * - 'low': Low Battery items (energy === 'low')
 * - 'shape': bare quick-captures needing 2 minutes of enrichment (prioritizing bounced/aging ones)
 */
export function pickOneFromPile(
  items: Item[],
  settings: UserSettings,
  options: {
    mode?: PickOneFilterMode;
    lowBatteryOnly?: boolean;
    passedIds: string[];
  },
  now: Date = new Date()
): { item: Item | null; poolCount: number; wrapped: boolean } {
  const mode: PickOneFilterMode = options.mode ?? (options.lowBatteryOnly ? 'low' : 'any');

  const candidates = getSortedPileItems(items, settings, now).filter((item) => {
    if (mode === 'low') {
      return item.energy === 'low';
    }
    if (mode === 'shape') {
      return isThinItem(item);
    }
    return true;
  });

  if (candidates.length === 0) {
    return { item: null, poolCount: 0, wrapped: false };
  }

  const passedSet = new Set(options.passedIds);
  const unpassed = candidates.filter((item) => !passedSet.has(item.id));
  const pool = unpassed.length > 0 ? unpassed : candidates;
  const wrapped = unpassed.length === 0 && options.passedIds.length > 0;

  const ranked = [...pool].sort((a, b) => {
    if (mode === 'shape') {
      // Surface highest-friction (most bounced / oldest) rough captures first for gentle shaping
      const scoreA = a.bounceCount * 0.5 + getDecayProgress(a, settings, now);
      const scoreB = b.bounceCount * 0.5 + getDecayProgress(b, settings, now);
      return scoreB - scoreA;
    }
    // In Any / Low Battery modes, gently favor lower bounceCount & fresher items
    const scoreA = a.bounceCount * 0.25 + getDecayProgress(a, settings, now);
    const scoreB = b.bounceCount * 0.25 + getDecayProgress(b, settings, now);
    return scoreA - scoreB;
  });

  return {
    item: ranked[0] ?? null,
    poolCount: candidates.length,
    wrapped,
  };
}
