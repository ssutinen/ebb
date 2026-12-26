import type { EbbState, Item, Workspace } from '../types';

export const STORAGE_KEY = 'ebb.local.state.v1';
const CURRENT_VERSION = 2;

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

export function createDefaultWorkspaces(now: Date = new Date()): Workspace[] {
  const nowIso = now.toISOString();
  return [
    {
      id: 'work',
      name: 'Work',
      enableReceipts: true,
      lastActiveSessionAt: nowIso,
      receiptScratchpad: ''
    },
    {
      id: 'personal',
      name: 'Personal',
      enableReceipts: false,
      lastActiveSessionAt: nowIso,
      receiptScratchpad: ''
    }
  ];
}

/**
 * Curated, calm starter state split cleanly into separate Work and Personal
 * workspaces so neither tide pollutes the other.
 */
export function createSeedState(now: Date = new Date()): EbbState {
  const nowIso = now.toISOString();
  const workspaces = createDefaultWorkspaces(now);

  const items: Item[] = [
    // --- WORK WORKSPACE ---
    {
      id: generateId(),
      workspaceId: 'work',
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
      bounceCount: 0
    },
    {
      id: generateId(),
      workspaceId: 'work',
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
      bounceCount: 0
    },
    {
      id: generateId(),
      workspaceId: 'work',
      text: 'Review design tokens PR with Sam',
      kind: 'soft',
      status: 'active',
      activeSlot: 2,
      breadcrumb: null,
      notes:
        'Focus on dark-mode contrast ratios and focus ring visibility. Reference [palette spec](https://example.com).',
      energy: 'low',
      contextCue: 'between meetings',
      includeInReceipt: true,
      deadlineAt: null,
      createdAt: daysAgo(now, 1),
      lastTouchedAt: hoursFromNow(now, -5),
      completedAt: null,
      compostedAt: null,
      bounceCount: 0
    },
    {
      id: generateId(),
      workspaceId: 'work',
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
      bounceCount: 0
    },
    {
      id: generateId(),
      workspaceId: 'work',
      text: 'Trim flaky timeout assertions in CI smoke suite',
      kind: 'soft',
      status: 'pile',
      activeSlot: null,
      breadcrumb: null,
      notes: 'Mostly occurring in the checkout retry spec under cold runners.',
      energy: 'low',
      contextCue: 'afternoon',
      includeInReceipt: true,
      deadlineAt: null,
      createdAt: daysAgo(now, 2),
      lastTouchedAt: daysAgo(now, 1),
      completedAt: null,
      compostedAt: null,
      bounceCount: 0
    },
    {
      id: generateId(),
      workspaceId: 'work',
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
      bounceCount: 1
    },
    {
      id: generateId(),
      workspaceId: 'work',
      text: 'Sketch lightweight webhook replay CLI helper',
      kind: 'soft',
      status: 'pile',
      activeSlot: null,
      breadcrumb: null,
      notes: null,
      energy: 'focus',
      contextCue: 'quiet block',
      includeInReceipt: false,
      deadlineAt: null,
      createdAt: daysAgo(now, 7.2),
      lastTouchedAt: daysAgo(now, 7.2),
      completedAt: null,
      compostedAt: null,
      bounceCount: 0
    },
    {
      id: generateId(),
      workspaceId: 'work',
      text: 'Benchmark alternative Markdown parsers for bundle size',
      kind: 'soft',
      status: 'pile',
      activeSlot: null,
      breadcrumb: null,
      notes: 'Current bundle is fine; only revisit if build crosses 250kb gzip.',
      energy: 'low',
      contextCue: null,
      includeInReceipt: false,
      deadlineAt: null,
      createdAt: daysAgo(now, 9.1),
      lastTouchedAt: daysAgo(now, 9.1),
      completedAt: null,
      compostedAt: null,
      bounceCount: 2
    },
    {
      id: generateId(),
      workspaceId: 'work',
      text: 'Draft exploratory RFC for multi-region read replicas',
      kind: 'soft',
      status: 'composted',
      activeSlot: null,
      breadcrumb: null,
      notes: 'Deferred until EU traffic exceeds 25% of peak load.',
      energy: 'focus',
      contextCue: null,
      includeInReceipt: false,
      deadlineAt: null,
      createdAt: daysAgo(now, 16),
      lastTouchedAt: daysAgo(now, 14),
      completedAt: null,
      compostedAt: daysAgo(now, 4),
      bounceCount: 1
    },

    // --- PERSONAL WORKSPACE ---
    {
      id: generateId(),
      workspaceId: 'personal',
      text: 'Pick up prescription before pharmacy closes',
      kind: 'anchor',
      status: 'pile',
      activeSlot: null,
      breadcrumb: null,
      notes: 'Corner pharmacy on Oak St — closes at 6pm.',
      energy: 'low',
      contextCue: 'errands',
      includeInReceipt: false,
      deadlineAt: hoursFromNow(now, 19),
      createdAt: daysAgo(now, 1),
      lastTouchedAt: hoursFromNow(now, -4),
      completedAt: null,
      compostedAt: null,
      bounceCount: 0
    },
    {
      id: generateId(),
      workspaceId: 'personal',
      text: 'Reply to Sam about Friday coffee & weekend hike',
      kind: 'soft',
      status: 'active',
      activeSlot: 1,
      breadcrumb: 'Thinking coastal trail if weather clears',
      notes:
        'Check trailhead parking notes before suggesting 9am.\n\n- [ ] Check tide chart\n- [ ] Confirm coffee spot near 4th St',
      energy: 'low',
      contextCue: 'evening',
      includeInReceipt: false,
      deadlineAt: null,
      createdAt: daysAgo(now, 1),
      lastTouchedAt: hoursFromNow(now, -3),
      completedAt: null,
      compostedAt: null,
      bounceCount: 0
    },
    {
      id: generateId(),
      workspaceId: 'personal',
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
      bounceCount: 0
    },
    {
      id: generateId(),
      workspaceId: 'personal',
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
      createdAt: daysAgo(now, 6.8),
      lastTouchedAt: daysAgo(now, 6.8),
      completedAt: null,
      compostedAt: null,
      bounceCount: 0
    },
    {
      id: generateId(),
      workspaceId: 'personal',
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
      createdAt: daysAgo(now, 9.2),
      lastTouchedAt: daysAgo(now, 9.2),
      completedAt: null,
      compostedAt: null,
      bounceCount: 2
    },
    {
      id: generateId(),
      workspaceId: 'personal',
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
      bounceCount: 1
    }
  ];

  return {
    version: CURRENT_VERSION,
    workspaces,
    activeWorkspaceId: 'work',
    items,
    settings: {
      decayDays: 10,
      amnesiaDays: 7,
      receiptCadence: 'weekly',
      lastActiveSessionAt: nowIso
    },
    theme: 'light'
  };
}

export function createEmptyState(now: Date = new Date()): EbbState {
  return {
    version: CURRENT_VERSION,
    workspaces: createDefaultWorkspaces(now),
    activeWorkspaceId: 'work',
    items: [],
    settings: {
      decayDays: 10,
      amnesiaDays: 7,
      receiptCadence: 'weekly',
      lastActiveSessionAt: now.toISOString()
    },
    theme: 'light'
  };
}

interface LegacyStateV1 {
  version?: number;
  items?: Array<Omit<Item, 'workspaceId'> & { workspaceId?: string }>;
  settings?: Partial<EbbState['settings']>;
  receiptScratchpad?: string;
  workspaces?: Workspace[];
  activeWorkspaceId?: string;
  theme?: 'light' | 'dark' | 'system';
}

export function normalizeState(parsed: LegacyStateV1, now: Date = new Date()): EbbState {
  const nowIso = now.toISOString();
  const baseSettings = {
    decayDays: Math.min(14, Math.max(7, Number(parsed.settings?.decayDays ?? 10))),
    amnesiaDays: Math.min(30, Math.max(2, Number(parsed.settings?.amnesiaDays ?? 7))),
    receiptCadence:
      parsed.settings?.receiptCadence === 'biweekly' ? ('biweekly' as const) : ('weekly' as const),
    lastActiveSessionAt: parsed.settings?.lastActiveSessionAt ?? nowIso
  };

  let workspaces: Workspace[];
  if (Array.isArray(parsed.workspaces) && parsed.workspaces.length > 0) {
    workspaces = parsed.workspaces.map((ws) => ({
      id: ws.id || generateId(),
      name: ws.name?.trim() || 'Workspace',
      enableReceipts: Boolean(ws.enableReceipts),
      lastActiveSessionAt: ws.lastActiveSessionAt || baseSettings.lastActiveSessionAt,
      receiptScratchpad: typeof ws.receiptScratchpad === 'string' ? ws.receiptScratchpad : ''
    }));
  } else {
    // Migrate v1 state cleanly into separate Work and Personal workspaces
    workspaces = createDefaultWorkspaces(now).map((ws) => ({
      ...ws,
      lastActiveSessionAt: baseSettings.lastActiveSessionAt,
      receiptScratchpad:
        ws.id === 'work' && typeof parsed.receiptScratchpad === 'string'
          ? parsed.receiptScratchpad
          : ''
    }));
  }

  const validIds = new Set(workspaces.map((w) => w.id));
  const fallbackWorkspaceId = workspaces[0].id;
  const activeWorkspaceId =
    parsed.activeWorkspaceId && validIds.has(parsed.activeWorkspaceId)
      ? parsed.activeWorkspaceId
      : fallbackWorkspaceId;

  const items: Item[] = (parsed.items ?? []).map((rawItem) => {
    let wsId = rawItem.workspaceId;
    if (!wsId || !validIds.has(wsId)) {
      // During v1 migration, route receipt-tagged items to Work and others to Personal if available
      if (validIds.has('work') && validIds.has('personal')) {
        wsId = rawItem.includeInReceipt || rawItem.kind === 'anchor' ? 'work' : 'personal';
      } else {
        wsId = fallbackWorkspaceId;
      }
    }
    return {
      ...rawItem,
      workspaceId: wsId
    } as Item;
  });

  return {
    version: CURRENT_VERSION,
    workspaces,
    activeWorkspaceId,
    items,
    settings: baseSettings,
    theme: parsed.theme === 'dark' || parsed.theme === 'system' ? parsed.theme : 'light'
  };
}

export function loadState(now: Date = new Date()): EbbState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createSeedState(now);
    }
    const parsed = JSON.parse(raw) as LegacyStateV1;
    if (!parsed || !Array.isArray(parsed.items)) {
      return createSeedState(now);
    }
    return normalizeState(parsed, now);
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
    { title: 'Composted', filter: (i) => i.status === 'composted' }
  ];

  for (const ws of state.workspaces) {
    const wsItems = state.items.filter((i) => i.workspaceId === ws.id);
    if (wsItems.length === 0) continue;

    lines.push(`## ${ws.name}`);
    lines.push('');

    for (const section of sections) {
      const matching = wsItems.filter(section.filter);
      if (matching.length === 0) continue;
      lines.push(`### ${section.title}`);
      lines.push('');
      for (const item of matching) {
        const prefix = item.status === 'done' ? '- [x] ' : '- [ ] ';
        const deadline = item.deadlineAt
          ? ` (due ${new Date(item.deadlineAt).toLocaleString()})`
          : '';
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
  }

  return lines.join('\n').trim();
}
