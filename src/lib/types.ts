export type ItemKind = 'anchor' | 'soft';
export type ItemStatus = 'pile' | 'active' | 'done' | 'composted';
export type EnergyLevel = 'low' | 'focus' | null;
export type ActiveSlotNumber = 1 | 2 | 3;
export type ReceiptCadence = 'weekly' | 'biweekly';
export type ProjectStatus = 'active' | 'paused' | 'done';

export interface Workspace {
  id: string;
  name: string;
  enableReceipts: boolean;
  lastActiveSessionAt: string;
  receiptScratchpad: string;
}

export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  status: ProjectStatus;
  blockers: string; // Stored as standard Markdown; edited via live inline rendering
  notes: string | null; // Optional project-level context scratchpad
  includeInReceipt: boolean; // Automatically pulled into workspace status receipts
  createdAt: string;
  updatedAt: string;
}

export interface Item {
  id: string;
  workspaceId: string;
  projectId: string | null; // Optional attachment to a Project (never required)
  text: string;
  kind: ItemKind;
  status: ItemStatus;

  // Spatial constancy: fixed slot 1, 2, or 3 when status === 'active'
  activeSlot: ActiveSlotNumber | null;

  // Context & scratchpad
  breadcrumb: string | null; // 1-line "where I left off" cue shown on the card
  notes: string | null; // Stored as standard Markdown; edited via live inline rendering

  // Optional, lightweight metadata (never required on entry)
  energy: EnergyLevel;
  contextCue: string | null; // e.g., "at desk", "this weekend"
  includeInReceipt: boolean; // Lightweight toggle for supervisor status reports

  // Hard Anchor fields (only populated when kind === 'anchor')
  deadlineAt: string | null; // ISO timestamp for real external deadlines

  // Lifecycle & friction tracking
  createdAt: string;
  lastTouchedAt: string; // Drives visual decay & compost timer (updated on note edits too)
  completedAt: string | null;
  compostedAt: string | null;
  bounceCount: number; // Increments when deferred, passed, or swapped out
}

export interface UserSettings {
  decayDays: number; // Default: 10 (configurable: 7–14)
  amnesiaDays: number; // Inactivity threshold for fresh slate (default: 7)
  receiptCadence: ReceiptCadence;
  lastActiveSessionAt: string;
}

export interface EbbState {
  version: number;
  workspaces: Workspace[];
  activeWorkspaceId: string;
  projects: Project[];
  items: Item[];
  settings: UserSettings;
  theme: 'light' | 'dark' | 'system';
}

export interface ParsedCapture {
  cleanText: string;
  energy: EnergyLevel;
  includeInReceipt: boolean;
  contextCue: string | null;
  detectedAnchor: {
    deadlineAt: string;
    matchedPhrase: string;
    displayLabel: string;
  } | null;
}
