import type { Item, ReceiptCadence } from '../types';

const MS_PER_DAY = 86400000;

export interface ReceiptData {
  windowLabel: string;
  windowStart: Date;
  windowEnd: Date;
  completed: Item[];
  inProgress: Item[];
}

export function getReceiptWindowDays(cadence: ReceiptCadence): number {
  return cadence === 'biweekly' ? 14 : 7;
}

/**
 * Builds the zero-overhead status receipt data from completed items
 * within the configured cadence and active/parked items carrying breadcrumbs.
 * Deep `notes` are intentionally excluded by default.
 */
export function buildReceiptData(
  items: Item[],
  cadence: ReceiptCadence,
  now: Date = new Date()
): ReceiptData {
  const days = getReceiptWindowDays(cadence);
  const windowStart = new Date(now.getTime() - days * MS_PER_DAY);
  const fmt = (d: Date) => d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  const windowLabel = `${fmt(windowStart)} – ${fmt(now)}`;

  const completed = items
    .filter((item) => {
      if (item.status !== 'done' || !item.completedAt) return false;
      const doneMs = new Date(item.completedAt).getTime();
      return !Number.isNaN(doneMs) && doneMs >= windowStart.getTime();
    })
    .sort((a, b) => new Date(b.completedAt ?? 0).getTime() - new Date(a.completedAt ?? 0).getTime());

  const inProgress = items
    .filter((item) => {
      if (item.status !== 'active' && item.status !== 'pile') return false;
      return Boolean(item.breadcrumb && item.breadcrumb.trim().length > 0) || item.includeInReceipt;
    })
    .sort((a, b) => {
      // Active items first, then pile items with breadcrumbs
      if (a.status === 'active' && b.status !== 'active') return -1;
      if (b.status === 'active' && a.status !== 'active') return 1;
      return (a.activeSlot ?? 9) - (b.activeSlot ?? 9);
    });

  return {
    windowLabel,
    windowStart,
    windowEnd: now,
    completed,
    inProgress,
  };
}

export function formatReceiptMarkdown(
  data: ReceiptData,
  selectedIds: Set<string>,
  scratchpadMarkdown: string
): string {
  const completedSelected = data.completed.filter((i) => selectedIds.has(i.id));
  const inProgressSelected = data.inProgress.filter((i) => selectedIds.has(i.id));

  const lines: string[] = [];
  lines.push(`### Status Update (${data.windowLabel})`);
  lines.push('');

  lines.push('**Completed**');
  if (completedSelected.length === 0) {
    lines.push('- *(No completed items selected)*');
  } else {
    for (const item of completedSelected) {
      const cue = item.breadcrumb ? ` — *${item.breadcrumb}*` : '';
      lines.push(`- ${item.text}${cue}`);
    }
  }
  lines.push('');

  if (inProgressSelected.length > 0) {
    lines.push('**In Progress / Parked**');
    for (const item of inProgressSelected) {
      const cue = item.breadcrumb ? ` — ${item.breadcrumb}` : '';
      lines.push(`- ${item.text}${cue}`);
    }
    lines.push('');
  }

  const trimmedNotes = scratchpadMarkdown.trim();
  if (trimmedNotes.length > 0) {
    lines.push('**Notes & Blockers**');
    lines.push(trimmedNotes);
    lines.push('');
  }

  return lines.join('\n').trim();
}
