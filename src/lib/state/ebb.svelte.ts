import type {
	ActiveSlotNumber,
	EbbState,
	EnergyLevel,
	Item,
	ItemKind,
	ReceiptCadence,
	UserSettings,
	Workspace
} from '../types';
import {
	applyFreshSlate,
	getDaysAway,
	getDoneToday,
	getFutureAnchors,
	getUpcomingAnchors,
	shouldTriggerFreshSlate,
	sweepCompost
} from '../engine/decay';
import {
	findFirstOpenSlot,
	getActiveSlots,
	getSortedPileItems,
	promoteToSlot,
	type ActiveSlotsTuple
} from '../engine/slots';
import {
	createDefaultWorkspaces,
	createEmptyState,
	createSeedState,
	exportStateAsMarkdown,
	generateId,
	loadState,
	normalizeState,
	saveState
} from '../engine/storage';

export interface CaptureOptions {
	text: string;
	kind: ItemKind;
	deadlineAt: string | null;
	energy: EnergyLevel;
	contextCue: string | null;
	includeInReceipt: boolean;
}

class EbbStore {
	workspaces = $state<Workspace[]>(createDefaultWorkspaces(new Date()));
	activeWorkspaceId = $state<string>('work');
	items = $state<Item[]>([]);
	settings = $state<UserSettings>({
		decayDays: 10,
		amnesiaDays: 7,
		receiptCadence: 'weekly',
		lastActiveSessionAt: new Date().toISOString()
	});
	theme = $state<'light' | 'dark' | 'system'>('light');
	now = $state<Date>(new Date());

	// UI surface states
	hydrated = $state<boolean>(false);
	activeNoteItemId = $state<string | null>(null);
	pileOpen = $state<boolean>(false);
	pileTab = $state<'pile' | 'composted'>('pile');
	pickOneOpen = $state<boolean>(false);
	receiptOpen = $state<boolean>(false);
	settingsOpen = $state<boolean>(false);
	freshSlatePromptOpen = $state<boolean>(false);
	freshSlateDaysAway = $state<number>(0);
	pendingSwapItemId = $state<string | null>(null);
	toastMessage = $state<string | null>(null);

	private toastTimer: ReturnType<typeof setTimeout> | null = null;
	private clockTimer: ReturnType<typeof setInterval> | null = null;

	// Derived active workspace & workspace-scoped views
	activeWorkspace = $derived<Workspace>(
		this.workspaces.find((w) => w.id === this.activeWorkspaceId) ?? this.workspaces[0]
	);

	receiptScratchpad = $derived<string>(this.activeWorkspace?.receiptScratchpad ?? '');

	workspaceItems = $derived<Item[]>(
		this.items.filter((i) => i.workspaceId === this.activeWorkspaceId)
	);

	activeSlots = $derived<ActiveSlotsTuple>(getActiveSlots(this.workspaceItems));
	upcomingAnchors = $derived<Item[]>(getUpcomingAnchors(this.workspaceItems, this.now));
	futureAnchors = $derived<Item[]>(getFutureAnchors(this.workspaceItems, this.now));
	pileItems = $derived<Item[]>(getSortedPileItems(this.workspaceItems, this.settings, this.now));
	compostedItems = $derived<Item[]>(
		this.workspaceItems
			.filter((i) => i.status === 'composted')
			.sort(
				(a, b) =>
					new Date(b.compostedAt ?? b.lastTouchedAt).getTime() -
					new Date(a.compostedAt ?? a.lastTouchedAt).getTime()
			)
	);
	doneToday = $derived<Item[]>(getDoneToday(this.workspaceItems, this.now));
	activeNoteItem = $derived<Item | null>(
		this.activeNoteItemId
			? (this.items.find((i) => i.id === this.activeNoteItemId) ?? null)
			: null
	);
	pendingSwapItem = $derived<Item | null>(
		this.pendingSwapItemId
			? (this.items.find((i) => i.id === this.pendingSwapItemId) ?? null)
			: null
	);

	init(): () => void {
		const loaded = loadState(new Date());
		const currentNow = new Date();
		this.now = currentNow;
		this.workspaces = loaded.workspaces;
		this.activeWorkspaceId = loaded.activeWorkspaceId;
		this.settings = loaded.settings;
		this.theme = loaded.theme;

		// Silently compost untouched soft items past decayDays across all workspaces
		const { items: sweptItems } = sweepCompost(loaded.items, loaded.settings, currentNow);
		this.items = sweptItems;

		// Check Guilt-Free Recovery (Amnesia Fresh Slate) for the active workspace
		this.checkFreshSlateForActiveWorkspace(currentNow);

		this.hydrated = true;
		this.applyThemeAttribute();
		this.persist();

		// Periodically refresh clock for decay transitions and midnight Done Today reset
		this.clockTimer = setInterval(() => {
			this.tickNow();
		}, 60000);

		return () => {
			if (this.clockTimer) clearInterval(this.clockTimer);
			if (this.toastTimer) clearTimeout(this.toastTimer);
		};
	}

	private checkFreshSlateForActiveWorkspace(currentNow: Date) {
		const ws = this.workspaces.find((w) => w.id === this.activeWorkspaceId);
		if (!ws) return;
		const wsItems = this.items.filter((i) => i.workspaceId === ws.id);
		const daysAway = getDaysAway(this.settings, currentNow, ws.lastActiveSessionAt);
		const needsFreshSlate = shouldTriggerFreshSlate(
			this.settings,
			wsItems,
			currentNow,
			ws.lastActiveSessionAt
		);

		if (needsFreshSlate) {
			this.freshSlateDaysAway = daysAway;
			this.freshSlatePromptOpen = true;
		} else {
			this.touchWorkspaceSession(ws.id, currentNow.toISOString());
		}
	}

	private touchWorkspaceSession(workspaceId: string, nowIso: string) {
		this.workspaces = this.workspaces.map((ws) =>
			ws.id === workspaceId ? { ...ws, lastActiveSessionAt: nowIso } : ws
		);
		this.settings = {
			...this.settings,
			lastActiveSessionAt: nowIso
		};
	}

	private tickNow() {
		const currentNow = new Date();
		this.now = currentNow;
		const { items, newlyCompostedCount } = sweepCompost(this.items, this.settings, currentNow);
		if (newlyCompostedCount > 0) {
			this.items = items;
			this.persist();
		}
	}

	private persist() {
		if (!this.hydrated || typeof window === 'undefined') return;
		const snapshot: EbbState = {
			version: 2,
			workspaces: this.workspaces,
			activeWorkspaceId: this.activeWorkspaceId,
			items: this.items,
			settings: this.settings,
			theme: this.theme
		};
		saveState(snapshot);
	}

	showToast(message: string) {
		this.toastMessage = message;
		if (this.toastTimer) clearTimeout(this.toastTimer);
		this.toastTimer = setTimeout(() => {
			this.toastMessage = null;
		}, 3200);
	}

	applyThemeAttribute() {
		if (typeof document === 'undefined') return;
		const resolved =
			this.theme === 'system'
				? window.matchMedia('(prefers-color-scheme: dark)').matches
					? 'dark'
					: 'light'
				: this.theme;
		document.documentElement.setAttribute('data-theme', resolved);
	}

	toggleTheme() {
		this.theme = this.theme === 'dark' ? 'light' : 'dark';
		this.applyThemeAttribute();
		this.persist();
	}

	// --- Workspace Management ---

	switchWorkspace(workspaceId: string) {
		if (workspaceId === this.activeWorkspaceId) return;
		const target = this.workspaces.find((w) => w.id === workspaceId);
		if (!target) return;

		this.activeWorkspaceId = workspaceId;
		this.activeNoteItemId = null;
		this.pendingSwapItemId = null;
		this.pickOneOpen = false;
		this.receiptOpen = false;

		const currentNow = new Date();
		this.now = currentNow;
		this.checkFreshSlateForActiveWorkspace(currentNow);
		this.persist();
		this.showToast(`Switched to ${target.name}`);
	}

	createWorkspace(name: string, enableReceipts = false): Workspace | null {
		const trimmed = name.trim();
		if (!trimmed) return null;
		const nowIso = new Date().toISOString();
		const newWs: Workspace = {
			id: generateId(),
			name: trimmed,
			enableReceipts,
			lastActiveSessionAt: nowIso,
			receiptScratchpad: ''
		};
		this.workspaces = [...this.workspaces, newWs];
		this.activeWorkspaceId = newWs.id;
		this.activeNoteItemId = null;
		this.pileOpen = false;
		this.persist();
		this.showToast(`Created ${trimmed} workspace`);
		return newWs;
	}

	renameWorkspace(workspaceId: string, name: string) {
		const trimmed = name.trim();
		if (!trimmed) return;
		this.workspaces = this.workspaces.map((ws) =>
			ws.id === workspaceId ? { ...ws, name: trimmed } : ws
		);
		this.persist();
	}

	toggleWorkspaceReceipts(workspaceId: string) {
		this.workspaces = this.workspaces.map((ws) =>
			ws.id === workspaceId ? { ...ws, enableReceipts: !ws.enableReceipts } : ws
		);
		this.persist();
	}

	deleteWorkspace(workspaceId: string) {
		if (this.workspaces.length <= 1) return;
		const target = this.workspaces.find((w) => w.id === workspaceId);
		if (!target) return;

		const remaining = this.workspaces.filter((w) => w.id !== workspaceId);
		const fallbackId = remaining[0].id;

		// Preserve any items by moving them safely to the fallback workspace's Pile
		this.items = this.items.map((item) => {
			if (item.workspaceId !== workspaceId) return item;
			return {
				...item,
				workspaceId: fallbackId,
				status: item.status === 'active' ? 'pile' : item.status,
				activeSlot: null
			};
		});

		this.workspaces = remaining;
		if (this.activeWorkspaceId === workspaceId) {
			this.activeWorkspaceId = fallbackId;
		}
		this.activeNoteItemId = null;
		this.persist();
		this.showToast(`Removed ${target.name} workspace`);
	}

	moveItemToWorkspace(itemId: string, targetWorkspaceId: string) {
		const targetWs = this.workspaces.find((w) => w.id === targetWorkspaceId);
		if (!targetWs) return;
		const nowIso = new Date().toISOString();

		this.items = this.items.map((item) => {
			if (item.id !== itemId) return item;
			return {
				...item,
				workspaceId: targetWorkspaceId,
				status: item.status === 'active' ? 'pile' : item.status,
				activeSlot: null,
				lastTouchedAt: nowIso
			};
		});

		if (this.activeNoteItemId === itemId) {
			this.activeNoteItemId = null;
		}
		this.persist();
		this.showToast(`Moved to ${targetWs.name}`);
	}

	// --- Core Item Actions ---

	captureItem(opts: CaptureOptions): Item {
		const nowIso = new Date().toISOString();
		const newItem: Item = {
			id: generateId(),
			workspaceId: this.activeWorkspaceId,
			text: opts.text.trim(),
			kind: opts.kind,
			status: 'pile',
			activeSlot: null,
			breadcrumb: null,
			notes: null,
			energy: opts.energy,
			contextCue: opts.contextCue,
			includeInReceipt: opts.includeInReceipt || Boolean(this.activeWorkspace?.enableReceipts),
			deadlineAt: opts.kind === 'anchor' ? opts.deadlineAt : null,
			createdAt: nowIso,
			lastTouchedAt: nowIso,
			completedAt: null,
			compostedAt: null,
			bounceCount: 0
		};

		this.items = [newItem, ...this.items];
		this.touchWorkspaceSession(this.activeWorkspaceId, nowIso);
		this.persist();

		if (newItem.kind === 'anchor') {
			this.showToast(`Added to ${this.activeWorkspace.name} Hard Anchors`);
		} else {
			this.showToast(`Dropped into ${this.activeWorkspace.name} Pile`);
		}
		return newItem;
	}

	requestPromoteToActive(itemId: string, preferredSlot?: ActiveSlotNumber) {
		const targetItem = this.items.find((i) => i.id === itemId);
		if (!targetItem) return;

		if (targetItem.status === 'active' && targetItem.activeSlot !== null) {
			return;
		}

		const wsItems = this.items.filter((i) => i.workspaceId === targetItem.workspaceId);
		const slot = preferredSlot ?? findFirstOpenSlot(wsItems);
		if (slot !== null) {
			this.items = promoteToSlot(this.items, itemId, slot, new Date());
			this.persist();
			this.showToast(`Placed in Slot ${slot}`);
		} else {
			// Capacity enforcement: Active 3 in this workspace is full, prompt quick swap
			this.pendingSwapItemId = itemId;
		}
	}

	confirmSwapIntoSlot(slot: ActiveSlotNumber) {
		if (!this.pendingSwapItemId) return;
		this.items = promoteToSlot(this.items, this.pendingSwapItemId, slot, new Date());
		this.pendingSwapItemId = null;
		this.persist();
		this.showToast(`Swapped into Slot ${slot}`);
	}

	cancelSwap() {
		this.pendingSwapItemId = null;
	}

	markDone(itemId: string) {
		const nowIso = new Date().toISOString();
		this.items = this.items.map((item) =>
			item.id === itemId
				? {
						...item,
						status: 'done',
						activeSlot: null, // Spatial constancy: leaves its slot open
						completedAt: nowIso,
						lastTouchedAt: nowIso
					}
				: item
		);
		this.persist();
	}

	undoDone(itemId: string) {
		const nowIso = new Date().toISOString();
		this.items = this.items.map((item) =>
			item.id === itemId
				? {
						...item,
						status: 'pile',
						activeSlot: null,
						completedAt: null,
						lastTouchedAt: nowIso
					}
				: item
		);
		this.persist();
		this.showToast('Returned to The Pile');
	}

	parkItem(itemId: string, breadcrumb: string, stepBackToPile: boolean) {
		const nowIso = new Date().toISOString();
		const trimmed = breadcrumb.trim() || null;
		this.items = this.items.map((item) => {
			if (item.id !== itemId) return item;
			if (stepBackToPile) {
				return {
					...item,
					breadcrumb: trimmed,
					status: 'pile',
					activeSlot: null,
					lastTouchedAt: nowIso,
					bounceCount: item.bounceCount + 1
				};
			}
			return {
				...item,
				breadcrumb: trimmed,
				lastTouchedAt: nowIso
			};
		});
		this.persist();
		this.showToast(stepBackToPile ? 'Parked in The Pile' : 'Breadcrumb saved');
	}

	dropItem(itemId: string) {
		const nowIso = new Date().toISOString();
		this.items = this.items.map((item) =>
			item.id === itemId
				? {
						...item,
						status: 'composted',
						activeSlot: null,
						compostedAt: nowIso,
						bounceCount: item.status === 'active' ? item.bounceCount + 1 : item.bounceCount
					}
				: item
		);
		if (this.activeNoteItemId === itemId) {
			this.activeNoteItemId = null;
		}
		this.persist();
		this.showToast('Quietly composted');
	}

	passItem(itemId: string) {
		this.items = this.items.map((item) =>
			item.id === itemId
				? {
						...item,
						bounceCount: item.bounceCount + 1
					}
				: item
		);
		this.persist();
	}

	rescueItem(itemId: string, promoteToActive = false) {
		const nowIso = new Date().toISOString();
		this.items = this.items.map((item) =>
			item.id === itemId
				? {
						...item,
						status: 'pile',
						activeSlot: null,
						compostedAt: null,
						completedAt: null,
						lastTouchedAt: nowIso
					}
				: item
		);
		this.persist();

		if (promoteToActive) {
			this.requestPromoteToActive(itemId);
		} else {
			this.showToast('Rescued to The Pile');
		}
	}

	updateItem(
		itemId: string,
		patch: Partial<
			Pick<
				Item,
				| 'text'
				| 'breadcrumb'
				| 'notes'
				| 'energy'
				| 'contextCue'
				| 'includeInReceipt'
				| 'kind'
				| 'deadlineAt'
			>
		>
	) {
		const nowIso = new Date().toISOString();
		this.items = this.items.map((item) => {
			if (item.id !== itemId) return item;
			const nextKind = patch.kind ?? item.kind;
			return {
				...item,
				...patch,
				kind: nextKind,
				deadlineAt: nextKind === 'anchor' ? (patch.deadlineAt ?? item.deadlineAt) : null,
				lastTouchedAt: nowIso
			};
		});
		this.persist();
	}

	deleteItemPermanently(itemId: string) {
		this.items = this.items.filter((i) => i.id !== itemId);
		if (this.activeNoteItemId === itemId) {
			this.activeNoteItemId = null;
		}
		this.persist();
		this.showToast('Removed');
	}

	// --- Navigation ---

	openNotes(itemId: string) {
		this.activeNoteItemId = itemId;
	}

	closeNotes() {
		this.activeNoteItemId = null;
	}

	openPile(tab: 'pile' | 'composted' = 'pile') {
		this.pileTab = tab;
		this.pileOpen = true;
	}

	closePile() {
		this.pileOpen = false;
	}

	// --- Guilt-Free Recovery (Fresh Slate — scoped to active workspace) ---

	acceptFreshSlate() {
		const now = new Date();
		const { items, sweptCount } = applyFreshSlate(this.items, now, this.activeWorkspaceId);
		this.items = items;
		this.touchWorkspaceSession(this.activeWorkspaceId, now.toISOString());
		this.freshSlatePromptOpen = false;
		this.persist();
		this.showToast(
			sweptCount > 0
				? `${this.activeWorkspace.name} fresh slate ready — ${sweptCount} soft ${sweptCount === 1 ? 'item' : 'items'} composted`
				: `${this.activeWorkspace.name} fresh slate ready`
		);
	}

	dismissFreshSlate() {
		this.touchWorkspaceSession(this.activeWorkspaceId, new Date().toISOString());
		this.freshSlatePromptOpen = false;
		this.persist();
	}

	// --- Settings & Receipts ---

	updateSettings(patch: Partial<Pick<UserSettings, 'decayDays' | 'amnesiaDays' | 'receiptCadence'>>) {
		this.settings = {
			...this.settings,
			...patch
		};
		const { items } = sweepCompost(this.items, this.settings, this.now);
		this.items = items;
		this.persist();
	}

	updateReceiptScratchpad(markdown: string) {
		this.workspaces = this.workspaces.map((ws) =>
			ws.id === this.activeWorkspaceId ? { ...ws, receiptScratchpad: markdown } : ws
		);
		this.persist();
	}

	setReceiptCadence(cadence: ReceiptCadence) {
		this.updateSettings({ receiptCadence: cadence });
	}

	// --- Search strictly inside active workspace (Active, Pile, Done, Composted) ---

	searchItems(query: string): Item[] {
		const q = query.trim().toLowerCase();
		if (!q) return [];
		return this.workspaceItems
			.filter((item) => {
				const haystack = [
					item.text,
					item.breadcrumb ?? '',
					item.notes ?? '',
					item.contextCue ?? ''
				]
					.join(' ')
					.toLowerCase();
				return haystack.includes(q);
			})
			.sort((a, b) => {
				const order = { active: 0, pile: 1, composted: 2, done: 3 };
				return order[a.status] - order[b.status];
			});
	}

	// --- Backup, Export, & Time Simulation ---

	getExportJson(): string {
		const snapshot: EbbState = {
			version: 2,
			workspaces: this.workspaces,
			activeWorkspaceId: this.activeWorkspaceId,
			items: this.items,
			settings: this.settings,
			theme: this.theme
		};
		return JSON.stringify(snapshot, null, 2);
	}

	getExportMarkdown(): string {
		return exportStateAsMarkdown({
			version: 2,
			workspaces: this.workspaces,
			activeWorkspaceId: this.activeWorkspaceId,
			items: this.items,
			settings: this.settings,
			theme: this.theme
		});
	}

	importJson(raw: string): boolean {
		try {
			const parsed = JSON.parse(raw);
			if (!parsed || !Array.isArray(parsed.items)) return false;
			const normalized = normalizeState(parsed, new Date());
			this.workspaces = normalized.workspaces;
			this.activeWorkspaceId = normalized.activeWorkspaceId;
			this.items = normalized.items;
			this.settings = normalized.settings;
			this.theme = normalized.theme;
			this.activeNoteItemId = null;
			this.applyThemeAttribute();
			this.persist();
			this.showToast('Backup restored');
			return true;
		} catch {
			return false;
		}
	}

	resetToSampleData() {
		const seed = createSeedState(new Date());
		this.workspaces = seed.workspaces;
		this.activeWorkspaceId = seed.activeWorkspaceId;
		this.items = seed.items;
		this.settings = seed.settings;
		this.activeNoteItemId = null;
		this.persist();
		this.showToast('Sample Work & Personal tides loaded');
	}

	clearToEmptySlate() {
		const empty = createEmptyState(new Date());
		this.workspaces = empty.workspaces;
		this.activeWorkspaceId = empty.activeWorkspaceId;
		this.items = empty.items;
		this.settings = empty.settings;
		this.activeNoteItemId = null;
		this.persist();
		this.showToast('Cleared to open slates');
	}

	/**
	 * Preview how the active workspace feels after being away (e.g. 8 days):
	 * ages soft items in the active workspace and triggers Guilt-Free Recovery.
	 */
	previewAbsence(days: number) {
		const shiftMs = days * 86400000;
		const now = new Date();
		const wsId = this.activeWorkspaceId;

		this.items = this.items.map((item) =>
			item.workspaceId === wsId
				? {
						...item,
						lastTouchedAt: new Date(new Date(item.lastTouchedAt).getTime() - shiftMs).toISOString()
					}
				: item
		);

		const shiftedSessionIso = new Date(now.getTime() - shiftMs).toISOString();
		this.workspaces = this.workspaces.map((ws) =>
			ws.id === wsId ? { ...ws, lastActiveSessionAt: shiftedSessionIso } : ws
		);

		const { items } = sweepCompost(this.items, this.settings, now);
		this.items = items;
		this.settingsOpen = false;

		const wsItems = this.items.filter((i) => i.workspaceId === wsId);
		if (shouldTriggerFreshSlate(this.settings, wsItems, now, shiftedSessionIso)) {
			this.freshSlateDaysAway = days;
			this.freshSlatePromptOpen = true;
		}
		this.persist();
	}
}

export const ebb = new EbbStore();
