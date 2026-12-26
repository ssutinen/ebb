import type {
	ActiveSlotNumber,
	EbbState,
	EnergyLevel,
	Item,
	ItemKind,
	ReceiptCadence,
	UserSettings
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
	createEmptyState,
	createSeedState,
	exportStateAsMarkdown,
	generateId,
	loadState,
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
	items = $state<Item[]>([]);
	settings = $state<UserSettings>({
		decayDays: 10,
		amnesiaDays: 7,
		receiptCadence: 'weekly',
		lastActiveSessionAt: new Date().toISOString()
	});
	receiptScratchpad = $state<string>('');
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

	// Derived views
	activeSlots = $derived<ActiveSlotsTuple>(getActiveSlots(this.items));
	upcomingAnchors = $derived<Item[]>(getUpcomingAnchors(this.items, this.now));
	futureAnchors = $derived<Item[]>(getFutureAnchors(this.items, this.now));
	pileItems = $derived<Item[]>(getSortedPileItems(this.items, this.settings, this.now));
	compostedItems = $derived<Item[]>(
		this.items
			.filter((i) => i.status === 'composted')
			.sort(
				(a, b) =>
					new Date(b.compostedAt ?? b.lastTouchedAt).getTime() -
					new Date(a.compostedAt ?? a.lastTouchedAt).getTime()
			)
	);
	doneToday = $derived<Item[]>(getDoneToday(this.items, this.now));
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
		this.settings = loaded.settings;
		this.receiptScratchpad = loaded.receiptScratchpad;
		this.theme = loaded.theme;

		// Check Guilt-Free Recovery (Amnesia Fresh Slate) before updating lastActiveSessionAt
		const daysAway = getDaysAway(loaded.settings, currentNow);
		const needsFreshSlate = shouldTriggerFreshSlate(loaded.settings, loaded.items, currentNow);

		// Silently compost untouched soft items past decayDays
		const { items: sweptItems } = sweepCompost(loaded.items, loaded.settings, currentNow);
		this.items = sweptItems;

		if (needsFreshSlate) {
			this.freshSlateDaysAway = daysAway;
			this.freshSlatePromptOpen = true;
		} else {
			this.settings = {
				...this.settings,
				lastActiveSessionAt: currentNow.toISOString()
			};
		}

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
			version: 1,
			items: this.items,
			settings: this.settings,
			receiptScratchpad: this.receiptScratchpad,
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

	// --- Core Item Actions ---

	captureItem(opts: CaptureOptions): Item {
		const nowIso = new Date().toISOString();
		const newItem: Item = {
			id: generateId(),
			text: opts.text.trim(),
			kind: opts.kind,
			status: 'pile',
			activeSlot: null,
			breadcrumb: null,
			notes: null,
			energy: opts.energy,
			contextCue: opts.contextCue,
			includeInReceipt: opts.includeInReceipt,
			deadlineAt: opts.kind === 'anchor' ? opts.deadlineAt : null,
			createdAt: nowIso,
			lastTouchedAt: nowIso,
			completedAt: null,
			compostedAt: null,
			bounceCount: 0
		};

		this.items = [newItem, ...this.items];
		this.settings = { ...this.settings, lastActiveSessionAt: nowIso };
		this.persist();

		if (newItem.kind === 'anchor') {
			this.showToast('Added to Hard Anchors');
		} else {
			this.showToast('Dropped into The Pile');
		}
		return newItem;
	}

	requestPromoteToActive(itemId: string, preferredSlot?: ActiveSlotNumber) {
		const targetItem = this.items.find((i) => i.id === itemId);
		if (!targetItem) return;

		if (targetItem.status === 'active' && targetItem.activeSlot !== null) {
			return;
		}

		const slot = preferredSlot ?? findFirstOpenSlot(this.items);
		if (slot !== null) {
			this.items = promoteToSlot(this.items, itemId, slot, new Date());
			this.persist();
			this.showToast(`Placed in Slot ${slot}`);
		} else {
			// Capacity enforcement: Active 3 is full, prompt quick swap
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

	// --- Navigation / Drawers ---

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

	// --- Guilt-Free Recovery (Fresh Slate) ---

	acceptFreshSlate() {
		const now = new Date();
		const { items, sweptCount } = applyFreshSlate(this.items, now);
		this.items = items;
		this.settings = {
			...this.settings,
			lastActiveSessionAt: now.toISOString()
		};
		this.freshSlatePromptOpen = false;
		this.persist();
		this.showToast(
			sweptCount > 0
				? `Fresh slate ready — ${sweptCount} soft ${sweptCount === 1 ? 'item' : 'items'} quietly composted`
				: 'Fresh slate ready'
		);
	}

	dismissFreshSlate() {
		this.settings = {
			...this.settings,
			lastActiveSessionAt: new Date().toISOString()
		};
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
		this.receiptScratchpad = markdown;
		this.persist();
	}

	setReceiptCadence(cadence: ReceiptCadence) {
		this.updateSettings({ receiptCadence: cadence });
	}

	// --- Search across ALL items (Active, Pile, Done, Composted) ---

	searchItems(query: string): Item[] {
		const q = query.trim().toLowerCase();
		if (!q) return [];
		return this.items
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
			version: 1,
			items: this.items,
			settings: this.settings,
			receiptScratchpad: this.receiptScratchpad,
			theme: this.theme
		};
		return JSON.stringify(snapshot, null, 2);
	}

	getExportMarkdown(): string {
		return exportStateAsMarkdown({
			version: 1,
			items: this.items,
			settings: this.settings,
			receiptScratchpad: this.receiptScratchpad,
			theme: this.theme
		});
	}

	importJson(raw: string): boolean {
		try {
			const parsed = JSON.parse(raw) as Partial<EbbState>;
			if (!parsed || !Array.isArray(parsed.items)) return false;
			this.items = parsed.items;
			if (parsed.settings) {
				this.settings = {
					decayDays: Math.min(14, Math.max(7, Number(parsed.settings.decayDays ?? 10))),
					amnesiaDays: Math.min(30, Math.max(2, Number(parsed.settings.amnesiaDays ?? 7))),
					receiptCadence: parsed.settings.receiptCadence === 'biweekly' ? 'biweekly' : 'weekly',
					lastActiveSessionAt: new Date().toISOString()
				};
			}
			if (typeof parsed.receiptScratchpad === 'string') {
				this.receiptScratchpad = parsed.receiptScratchpad;
			}
			this.persist();
			this.showToast('Backup restored');
			return true;
		} catch {
			return false;
		}
	}

	resetToSampleData() {
		const seed = createSeedState(new Date());
		this.items = seed.items;
		this.settings = seed.settings;
		this.receiptScratchpad = '';
		this.activeNoteItemId = null;
		this.persist();
		this.showToast('Sample tide loaded');
	}

	clearToEmptySlate() {
		const empty = createEmptyState(new Date());
		this.items = empty.items;
		this.settings = empty.settings;
		this.receiptScratchpad = '';
		this.activeNoteItemId = null;
		this.persist();
		this.showToast('Cleared to an open slate');
	}

	/**
	 * Lets the user preview how Ebb's tide feels after being away (e.g. 8 days):
	 * ages soft items and triggers the Guilt-Free Recovery sheet.
	 */
	previewAbsence(days: number) {
		const shiftMs = days * 86400000;
		const now = new Date();
		this.items = this.items.map((item) => ({
			...item,
			lastTouchedAt: new Date(new Date(item.lastTouchedAt).getTime() - shiftMs).toISOString()
		}));
		this.settings = {
			...this.settings,
			lastActiveSessionAt: new Date(now.getTime() - shiftMs).toISOString()
		};
		const { items } = sweepCompost(this.items, this.settings, now);
		this.items = items;
		this.settingsOpen = false;
		if (shouldTriggerFreshSlate(this.settings, this.items, now)) {
			this.freshSlateDaysAway = days;
			this.freshSlatePromptOpen = true;
		}
		this.persist();
	}
}

export const ebb = new EbbStore();
