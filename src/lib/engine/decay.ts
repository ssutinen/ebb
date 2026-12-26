import type { Item, UserSettings } from '../types';

const MS_PER_DAY = 86400000;
const MS_PER_HOUR = 3600000;

/**
 * Returns fractional aging progress [0..Infinity) for a soft item.
 * Hard anchors do not visually decay.
 */
export function getDecayProgress(
  item: Item,
  settings: UserSettings,
  now: Date = new Date()
): number {
  if (item.kind === 'anchor') return 0;
  const touched = new Date(item.lastTouchedAt).getTime();
  if (Number.isNaN(touched)) return 0;
  const elapsedMs = Math.max(0, now.getTime() - touched);
  const shelfLifeMs = Math.max(1, settings.decayDays) * MS_PER_DAY;
  return elapsedMs / shelfLifeMs;
}

export type DecayStage = 'fresh' | 'settling' | 'drifting' | 'ebbing';

/**
 * Categorizes a soft item's tide stage so the UI can communicate aging via
 * calm surface/border/tide-bar cues while keeping text 100% legible.
 */
export function getDecayStage(
  item: Item,
  settings: UserSettings,
  now: Date = new Date()
): DecayStage {
  if (item.kind === 'anchor' || item.status === 'active') return 'fresh';
  const progress = getDecayProgress(item, settings, now);
  if (progress < 0.35) return 'fresh';
  if (progress < 0.65) return 'settling';
  if (progress < 0.85) return 'drifting';
  return 'ebbing';
}

/**
 * Returns a calm, legible shelf-life cue for soft items approaching compost.
 */
export function getDecayCue(
  item: Item,
  settings: UserSettings,
  now: Date = new Date()
): string | null {
  if (item.kind === 'anchor' || item.status !== 'pile') return null;
  const progress = getDecayProgress(item, settings, now);
  if (progress < 0.35) return null;
  const touched = new Date(item.lastTouchedAt).getTime();
  const remainingDays = Math.ceil(
    (touched + settings.decayDays * MS_PER_DAY - now.getTime()) / MS_PER_DAY
  );
  if (remainingDays <= 1) return 'composts in <1d';
  return `${remainingDays}d left`;
}

/**
 * Silently transitions untouched soft items in the Pile past `decayDays`
 * into `status: 'composted'`. Zero alerts, zero guilt badges.
 */
export function sweepCompost(
  items: Item[],
  settings: UserSettings,
  now: Date = new Date()
): { items: Item[]; newlyCompostedCount: number } {
  const nowIso = now.toISOString();
  let newlyCompostedCount = 0;

  const updated = items.map((item) => {
    if (item.kind === 'soft' && item.status === 'pile') {
      const progress = getDecayProgress(item, settings, now);
      if (progress >= 1) {
        newlyCompostedCount += 1;
        return {
          ...item,
          status: 'composted' as const,
          compostedAt: nowIso,
          activeSlot: null,
        };
      }
    }
    return item;
  });

  return { items: updated, newlyCompostedCount };
}

/**
 * Returns Hard Anchors due today or within the next 48 hours
 * (plus any uncompleted anchor from the past 24 hours so nothing real vanishes mid-day),
 * sorted chronologically.
 */
export function getUpcomingAnchors(items: Item[], now: Date = new Date()): Item[] {
  const horizonMs = now.getTime() + 48 * MS_PER_HOUR;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  return items
    .filter((item) => {
      if (item.kind !== 'anchor' || !item.deadlineAt) return false;
      if (item.status === 'done' || item.status === 'composted') return false;
      const dueMs = new Date(item.deadlineAt).getTime();
      if (Number.isNaN(dueMs)) return false;
      // Show anchors due today or within the next 48 hours (and still-open ones from today)
      return dueMs <= horizonMs && dueMs >= startOfToday - 24 * MS_PER_HOUR;
    })
    .sort((a, b) => {
      const aTime = new Date(a.deadlineAt ?? 0).getTime();
      const bTime = new Date(b.deadlineAt ?? 0).getTime();
      return aTime - bTime;
    });
}

/**
 * Returns future Hard Anchors beyond the 48-hour top strip window.
 */
export function getFutureAnchors(items: Item[], now: Date = new Date()): Item[] {
  const horizonMs = now.getTime() + 48 * MS_PER_HOUR;

  return items
    .filter((item) => {
      if (item.kind !== 'anchor' || !item.deadlineAt) return false;
      if (item.status === 'done' || item.status === 'composted') return false;
      const dueMs = new Date(item.deadlineAt).getTime();
      return !Number.isNaN(dueMs) && dueMs > horizonMs;
    })
    .sort((a, b) => new Date(a.deadlineAt ?? 0).getTime() - new Date(b.deadlineAt ?? 0).getTime());
}

/**
 * Checks whether the user has been away long enough (>= amnesiaDays)
 * to offer a Guilt-Free Recovery (Fresh Slate).
 */
export function getDaysAway(
  settings: UserSettings,
  now: Date = new Date(),
  lastActiveSessionAtOverride?: string
): number {
  const lastActive = new Date(lastActiveSessionAtOverride ?? settings.lastActiveSessionAt).getTime();
  if (Number.isNaN(lastActive)) return 0;
  return Math.max(0, Math.floor((now.getTime() - lastActive) / MS_PER_DAY));
}

export function shouldTriggerFreshSlate(
  settings: UserSettings,
  items: Item[],
  now: Date = new Date(),
  lastActiveSessionAtOverride?: string
): boolean {
  const daysAway = getDaysAway(settings, now, lastActiveSessionAtOverride);
  if (daysAway < settings.amnesiaDays) return false;
  return items.some(
    (item) => item.kind === 'soft' && (item.status === 'active' || item.status === 'pile')
  );
}

/**
 * Sweeps stale soft items from Active and Pile into Composted cleanly,
 * preserving Hard Anchors and keeping everything searchable/rescuable.
 * When workspaceId is provided, only items in that workspace are swept.
 */
export function applyFreshSlate(
  items: Item[],
  now: Date = new Date(),
  workspaceId?: string
): { items: Item[]; sweptCount: number } {
  const nowIso = now.toISOString();
  let sweptCount = 0;

  const updated = items.map((item) => {
    if (workspaceId && item.workspaceId !== workspaceId) return item;
    if (item.kind === 'soft' && (item.status === 'active' || item.status === 'pile')) {
      sweptCount += 1;
      return {
        ...item,
        status: 'composted' as const,
        activeSlot: null,
        compostedAt: nowIso,
      };
    }
    return item;
  });

  return { items: updated, sweptCount };
}

/**
 * Returns items completed today (resets cleanly at local midnight).
 */
export function getDoneToday(items: Item[], now: Date = new Date()): Item[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return items
    .filter((item) => {
      if (item.status !== 'done' || !item.completedAt) return false;
      const doneMs = new Date(item.completedAt).getTime();
      return !Number.isNaN(doneMs) && doneMs >= startOfToday;
    })
    .sort((a, b) => new Date(b.completedAt ?? 0).getTime() - new Date(a.completedAt ?? 0).getTime());
}
