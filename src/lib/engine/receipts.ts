import type { Item, Project, ReceiptCadence } from '../types';

const MS_PER_DAY = 86400000;

export interface ProjectReceiptEntry {
  project: Project;
  completed: Item[];
  inProgress: Item[];
  hasProgress: boolean;
}

export interface ReceiptData {
  windowLabel: string;
  windowStart: Date;
  windowEnd: Date;
  projectEntries: ProjectReceiptEntry[];
  unattachedCompleted: Item[];
  unattachedInProgress: Item[];
  completed: Item[];
  inProgress: Item[];
}

export function getReceiptWindowDays(cadence: ReceiptCadence): number {
  return cadence === 'biweekly' ? 14 : 7;
}

/**
 * Builds the zero-overhead status receipt data:
 * - Every active project with `includeInReceipt: true` is pulled in automatically,
 *   even when it has zero completed or active/parked items ("No progress"), along
 *   with any project-level blockers.
 * - Unattached completed work and parked breadcrumbs are grouped cleanly underneath.
 * - Private item `notes` are intentionally excluded by default.
 */
export function buildReceiptData(
  items: Item[],
  cadence: ReceiptCadence,
  now: Date = new Date(),
  projects: Project[] = []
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
      if (item.status === 'active') return true;
      return Boolean(item.breadcrumb && item.breadcrumb.trim().length > 0) || item.includeInReceipt;
    })
    .sort((a, b) => {
      if (a.status === 'active' && b.status !== 'active') return -1;
      if (b.status === 'active' && a.status !== 'active') return 1;
      return (a.activeSlot ?? 9) - (b.activeSlot ?? 9);
    });

  const activeProjects = projects
    .filter((p) => p.status === 'active' && p.includeInReceipt)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const activeProjectIds = new Set(activeProjects.map((p) => p.id));

  const projectEntries: ProjectReceiptEntry[] = activeProjects.map((project) => {
    const projCompleted = completed.filter((i) => i.projectId === project.id);
    const projInProgress = inProgress.filter(
      (i) =>
        i.projectId === project.id &&
        (i.status === 'active' || Boolean(i.breadcrumb && i.breadcrumb.trim().length > 0))
    );
    return {
      project,
      completed: projCompleted,
      inProgress: projInProgress,
      hasProgress: projCompleted.length > 0 || projInProgress.length > 0
    };
  });

  const unattachedCompleted = completed.filter(
    (i) => !i.projectId || !activeProjectIds.has(i.projectId)
  );
  const unattachedInProgress = inProgress.filter(
    (i) =>
      (!i.projectId || !activeProjectIds.has(i.projectId)) &&
      (Boolean(i.breadcrumb && i.breadcrumb.trim().length > 0) || i.includeInReceipt)
  );

  return {
    windowLabel,
    windowStart,
    windowEnd: now,
    projectEntries,
    unattachedCompleted,
    unattachedInProgress,
    completed,
    inProgress
  };
}

export function formatReceiptMarkdown(
  data: ReceiptData,
  selectedItemIds: Set<string>,
  scratchpadMarkdown: string,
  selectedProjectIds?: Set<string>
): string {
  const lines: string[] = [];
  lines.push(`### Status Update (${data.windowLabel})`);
  lines.push('');

  const includedProjects = data.projectEntries.filter((entry) =>
    selectedProjectIds ? selectedProjectIds.has(entry.project.id) : true
  );

  if (includedProjects.length > 0) {
    for (const entry of includedProjects) {
      const projCompleted = entry.completed.filter((i) => selectedItemIds.has(i.id));
      const projInProgress = entry.inProgress.filter((i) => selectedItemIds.has(i.id));
      const blockers = entry.project.blockers.trim();

      lines.push(`**${entry.project.name}**`);

      if (projCompleted.length === 0 && projInProgress.length === 0) {
        lines.push('- No progress');
      } else {
        for (const item of projCompleted) {
          const cue = item.breadcrumb ? ` — *${item.breadcrumb}*` : '';
          lines.push(`- Completed: ${item.text}${cue}`);
        }
        for (const item of projInProgress) {
          const cue = item.breadcrumb ? ` — ${item.breadcrumb}` : '';
          lines.push(`- In progress: ${item.text}${cue}`);
        }
      }

      if (blockers.length > 0) {
        const blockerLines = blockers.split('\n').map((l) => l.replace(/^[-*]\s+/, '').trim()).filter(Boolean);
        if (blockerLines.length === 1) {
          lines.push(`- **Blocked by:** ${blockerLines[0]}`);
        } else {
          lines.push('- **Blocked by:**');
          for (const bl of blockerLines) {
            lines.push(`  - ${bl}`);
          }
        }
      }

      lines.push('');
    }
  }

  const otherCompleted = (
    includedProjects.length > 0 ? data.unattachedCompleted : data.completed
  ).filter((i) => selectedItemIds.has(i.id));
  const otherInProgress = (
    includedProjects.length > 0 ? data.unattachedInProgress : data.inProgress
  ).filter((i) => selectedItemIds.has(i.id));

  if (otherCompleted.length > 0 || includedProjects.length === 0) {
    lines.push(includedProjects.length > 0 ? '**Other Completed**' : '**Completed**');
    if (otherCompleted.length === 0) {
      lines.push('- *(No completed items selected)*');
    } else {
      for (const item of otherCompleted) {
        const cue = item.breadcrumb ? ` — *${item.breadcrumb}*` : '';
        lines.push(`- ${item.text}${cue}`);
      }
    }
    lines.push('');
  }

  if (otherInProgress.length > 0) {
    lines.push(
      includedProjects.length > 0 ? '**Other In Progress / Parked**' : '**In Progress / Parked**'
    );
    for (const item of otherInProgress) {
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
