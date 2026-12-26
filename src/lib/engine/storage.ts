import type { EbbState, Item } from '../types';

export const STORAGE_KEY = 'ebb.local.state.v1';
const CURRENT_VERSION = 1;

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ebb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

function hoursFromNow(now: Date, hours: number): string {
  return new Date(now.getTime() + hours * 3600000).toISOString();
}

function daysAgo(now: Date, days: number): string {
  return new Date(now.getTime() - days * 86400000).toISOString();
}

/**
 * Curated, calm starter state so a first-time visitor immediately experiences
 * Ebb's spatial constancy (Slot 3 intentionally open), Hard Anchors strip,
 * inline-rendered Markdown notes, visual decay steps in the Pile, and searchable compost.
 */
export function createSeedState(now: Date = new Date()): EbbState {
  const nowIso = now.toISOString();

  const items: Item[] = [
    {
      id: generateId(),
      text: 'Submit Q1 platform architecture brief',
      kind: 'anchor',
      status: 'pile',
      activeSlot: null,
      breadcrumb: 'Final diagram review with Maya pending',
      notes:
        '## Key points to cover\n\n- Keep the migration **zero-downtime** for read paths\n- Highlight latency drop (`p95 < 40ms`)\n\n- [x] Verify staging telemetry snapshot\n- [ ] Drop final PDF in shared folder',
      energy: 'focus',
      contextCue: 'at desk',
      includeInReceipt: true,
      deadlineAt: hoursFromNow(now, 26),
      createdAt: daysAgo(now, 2),
      lastTouchedAt: hoursFromNow(now, -3),
      completedAt: null,
      compostedAt: null,
      bounceCount: 0,
    },
    {
      id: generateId(),
      text: 'Refine onboarding copy for local-first sync',
      kind: 'soft',
      status: 'active',
      activeSlot: 1,
      breadcrumb: 'Drafted hero & privacy note — need calmer tone on step 3',
      notes:
        '### Copy principles\n\n> Clarity over cleverness. One sentence per idea.\n\n- Explain that data lives in the browser first\n- Avoid jargon like *eventual consistency*\n\n- [ ] Trim paragraph two by 30%\n- [ ] Check mobile line breaks',
      energy: 'focus',
      contextCue: 'morning focus',
      includeInReceipt: true,
      deadlineAt: null,
      createdAt: daysAgo(now, 1),
      lastTouchedAt: hoursFromNow(now, -2),
      completedAt: null,
      compostedAt: null,
      bounceCount: 0,
    },
    {
      id: generateId(),
      text: 'Reply to Sam about Friday coffee & design feedback',
      kind: 'soft',
      status: 'active',
      activeSlot: 2,
      breadcrumb: null,
      notes:
        'Mention the new reading room near 4th St. Bring sketches from [the prototype](https://example.com).',
      energy: 'low',
      contextCue: 'between meetings',
      includeInReceipt: false,
      deadlineAt: null,
      createdAt: daysAgo(now, 1),
      lastTouchedAt: hoursFromNow(now, -5),
      completedAt: null,
      compostedAt: null,
      bounceCount: 0,
    },
    {
      id: generateId(),
      text: 'Clean up stale feature flags in billing worker',
      kind: 'soft',
      status: 'done',
      activeSlot: null,
      breadcrumb: 'Removed 4 deprecated checkout flags',
      notes: null,
      energy: 'focus',
      contextCue: 'at desk',
      includeInReceipt: true,
      deadlineAt: null,
      createdAt: daysAgo(now, 2),
      lastTouchedAt: hoursFromNow(now, -1),
      completedAt: hoursFromNow(now, -1),
      compostedAt: null,
      bounceCount: 0,
    },
    {
      id: generateId(),
      text: 'Order replacement filter cartridges for espresso machine',
      kind: 'soft',
      status: 'pile',
      activeSlot: null,
      breadcrumb: null,
      notes: 'Model #CF-204 — pack of 3 lasts ~9 months.',
      energy: 'low',
      contextCue: 'this weekend',
      includeInReceipt: false,
      deadlineAt: null,
      createdAt: daysAgo(now, 2),
      lastTouchedAt: daysAgo(now, 1),
      completedAt: null,
      compostedAt: null,
      bounceCount: 0,
    },
    {
      id: generateId(),
      text: 'Audit accessibility contrast in dark palette tokens',
      kind: 'soft',
      status: 'pile',
      activeSlot: null,
      breadcrumb: null,
      notes: null,
      energy: 'focus',
      contextCue: 'at desk',
      includeInReceipt: true,
      deadlineAt: null,
      createdAt: daysAgo(now, 5),
      lastTouchedAt: daysAgo(now, 4.5),
      completedAt: null,
      compostedAt: null,
      bounceCount: 1,
    },
    {
      id: generateId(),
      text: 'Sort camera roll highlights from autumn coast trip',
      kind: 'soft',
      status: 'pile',
      activeSlot: null,
      breadcrumb: null,
      notes: null,
      energy: 'low',
      contextCue: 'evening',
      includeInReceipt: false,
      deadlineAt: null,
      createdAt: daysAgo(now, 7.2),
      lastTouchedAt: daysAgo(now, 7.2),
      completedAt: null,
      compostedAt: null,
      bounceCount: 0,
    },
    {
      id: generateId(),
      text: 'Research ergonomic split keyboards for travel bag',
      kind: 'soft',
      status: 'pile',
      activeSlot: null,
      breadcrumb: null,
      notes: 'Low-profile choc switches, wireless preferred.',
      energy: 'low',
      contextCue: null,
      includeInReceipt: false,
      deadlineAt: null,
      createdAt: daysAgo(now, 9.1),
      lastTouchedAt: daysAgo(now, 9.1),
      completedAt: null,
      compostedAt: null,
      bounceCount: 2,
    },
    {
      id: generateId(),
      text: 'Experiment with homemade sourdough focaccia recipe',
      kind: 'soft',
      status: 'composted',
      activeSlot: null,
      breadcrumb: null,
      notes: '80% hydration, overnight cold proof with rosemary and flaky salt.',
      energy: 'low',
      contextCue: 'this weekend',
      includeInReceipt: false,
      deadlineAt: null,
      createdAt: daysAgo(now, 16),
      lastTouchedAt: daysAgo(now, 14),
      completedAt: null,
      compostedAt: daysAgo(now, 4),
      bounceCount: 1,
    },
  ];

  return {
    version: CURRENT_VERSION,
    items,
    settings: {
      decayDays: 10,
      amnesiaDays: 7,
      receiptCadence: 'weekly',
      lastActiveSessionAt: nowIso,
    },
    receiptScratchpad: '',
    theme: 'light',
  };
}

export function createEmptyState(now: Date = new Date()): EbbState {
  return {
    version: CURRENT_VERSION,
    items: [],
    settings: {
      decayDays: 10,
      amnesiaDays: 7,
      receiptCadence: 'weekly',
      lastActiveSessionAt: now.toISOString(),
    },
    receiptScratchpad: '',
    theme: 'light',
  };
}

export function loadState(now: Date = new Date()): EbbState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createSeedState(now);
    }
    const parsed = JSON.parse(raw) as Partial<EbbState>;
    if (!parsed || !Array.isArray(parsed.items) || !parsed.settings) {
      return createSeedState(now);
    }
    return {
      version: CURRENT_VERSION,
      items: parsed.items,
      settings: {
        decayDays: Math.min(14, Math.max(7, Number(parsed.settings.decayDays ?? 10))),
        amnesiaDays: Math.min(30, Math.max(2, Number(parsed.settings.amnesiaDays ?? 7))),
        receiptCadence: parsed.settings.receiptCadence === 'biweekly' ? 'biweekly' : 'weekly',
        lastActiveSessionAt: parsed.settings.lastActiveSessionAt ?? now.toISOString(),
      },
      receiptScratchpad: typeof parsed.receiptScratchpad === 'string' ? parsed.receiptScratchpad : '',
      theme: parsed.theme === 'dark' || parsed.theme === 'system' ? parsed.theme : 'light',
    };
  } catch {
    return createSeedState(now);
  }
}

export function saveState(state: EbbState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function exportStateAsMarkdown(state: EbbState): string {
  const lines: string[] = [];
  lines.push(`# Ebb Export — ${new Date().toLocaleDateString()}`);
  lines.push('');

  const sections: { title: string; filter: (i: Item) => boolean }[] = [
    { title: 'Active 3', filter: (i) => i.status === 'active' },
    { title: 'Hard Anchors', filter: (i) => i.kind === 'anchor' && i.status === 'pile' },
    { title: 'The Pile', filter: (i) => i.kind === 'soft' && i.status === 'pile' },
    { title: 'Completed', filter: (i) => i.status === 'done' },
    { title: 'Composted', filter: (i) => i.status === 'composted' },
  ];

  for (const section of sections) {
    const matching = state.items.filter(section.filter);
    if (matching.length === 0) continue;
    lines.push(`## ${section.title}`);
    lines.push('');
    for (const item of matching) {
      const prefix = item.status === 'done' ? '- [x] ' : '- [ ] ';
      const deadline = item.deadlineAt ? ` (due ${new Date(item.deadlineAt).toLocaleString()})` : '';
      lines.push(`${prefix}**${item.text}**${deadline}`);
      if (item.breadcrumb) {
        lines.push(`  - *Breadcrumb:* ${item.breadcrumb}`);
      }
      if (item.notes && item.notes.trim()) {
        const indented = item.notes
          .trim()
          .split('\n')
          .map((l) => `  > ${l}`)
          .join('\n');
        lines.push(indented);
      }
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}
