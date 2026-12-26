import type {
	ActiveSlotNumber,
	EbbState,
	EnergyLevel,
	Item,
	ItemKind,
	Project,
	ProjectStatus,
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
	saveState,
	STORAGE_KEY
} from '../engine/storage';
import {
	clearFileHandleFromIdb,
	isFileSyncSupported,
	loadFileHandleFromIdb,
	loadStateFromIdb,
	pickExistingSyncFile,
	pickNewSyncFile,
	queryFileReadWritePermission,
	readStateFromFile,
	requestBrowserPersistence,
	requestFileReadWritePermission,
	saveFileHandleToIdb,
	saveStateToIdb,
	writeStateToFile,
	type BrowserPersistenceStatus,
	type FileHandleLike,
	type FileSyncStatus
} from '../engine/persistence';

interface BeforeInstallPromptEvent extends Event {
	prompt(): Promise<void>;
	userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface CaptureOptions {
	text: string;
	kind: ItemKind;
	deadlineAt: string | null;
	energy: EnergyLevel;
	contextCue: string | null;
	includeInReceipt: boolean;
	projectId?: string | null;
}

class EbbStore {
	workspaces = $state<Workspace[]>(createDefaultWorkspaces(new Date()));
	activeWorkspaceId = $state<string>('work');
	projects = $state<Project[]>([]);
	items = $state<Item[]>([]);
	settings = $state<UserSettings>({
		decayDays: 10,
		amnesiaDays: 7,
		receiptCadence: 'weekly',
		lastActiveSessionAt: new Date().toISOString()
	});
	theme = $state<'light' | 'dark' | 'system'>('light');
	now = $state<Date>(new Date());

	// Durability, Local File Sync & PWA states
	browserPersistence = $state<BrowserPersistenceStatus>('unknown');
	fileSyncStatus = $state<FileSyncStatus>('unlinked');
	linkedFileName = $state<string | null>(null);
	lastFileSyncAt = $state<string | null>(null);
	fileSyncError = $state<string | null>(null);
	pwaInstalled = $state<boolean>(false);
	pwaInstallAvailable = $state<boolean>(false);
	serviceWorkerReady = $state<boolean>(false);

	// UI surface states
	hydrated = $state<boolean>(false);
	activeNoteItemId = $state<string | null>(null);
	noteFocusBreadcrumb = $state<boolean>(false);
	activeProjectId = $state<string | null>(null);
	pileOpen = $state<boolean>(false);
	pileTab = $state<'pile' | 'composted'>('pile');
	projectsOpen = $state<boolean>(false);
	pickOneOpen = $state<boolean>(false);
	pickOneInitialMode = $state<'any' | 'low' | 'shape'>('any');
	receiptOpen = $state<boolean>(false);
	settingsOpen = $state<boolean>(false);
	freshSlatePromptOpen = $state<boolean>(false);
	freshSlateDaysAway = $state<number>(0);
	pendingSwapItemId = $state<string | null>(null);
	toastMessage = $state<string | null>(null);

	private toastTimer: ReturnType<typeof setTimeout> | null = null;
	private clockTimer: ReturnType<typeof setInterval> | null = null;
	private fileWriteTimer: ReturnType<typeof setTimeout> | null = null;
	private syncFileHandle: FileHandleLike | null = null;
	private deferredInstallPrompt: BeforeInstallPromptEvent | null = null;

	// Derived active workspace & workspace-scoped views
	activeWorkspace = $derived<Workspace>(
		this.workspaces.find((w) => w.id === this.activeWorkspaceId) ?? this.workspaces[0]
	);

	receiptScratchpad = $derived<string>(this.activeWorkspace?.receiptScratchpad ?? '');

	workspaceProjects = $derived<Project[]>(
		this.projects
			.filter((p) => p.workspaceId === this.activeWorkspaceId)
			.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
	);

	activeWorkspaceProjects = $derived<Project[]>(
		this.workspaceProjects.filter((p) => p.status === 'active')
	);

	activeProject = $derived<Project | null>(
		this.activeProjectId
			? (this.projects.find((p) => p.id === this.activeProjectId) ?? null)
			: null
	);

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

	getProjectName(projectId: string | null): string | null {
		if (!projectId) return null;
		return this.projects.find((p) => p.id === projectId)?.name ?? null;
	}

	init(): () => void {
		const hadLocalStorage =
			typeof window !== 'undefined' && window.localStorage.getItem(STORAGE_KEY) !== null;
		const loaded = loadState(new Date());
		const currentNow = new Date();
		this.now = currentNow;
		this.workspaces = loaded.workspaces;
		this.activeWorkspaceId = loaded.activeWorkspaceId;
		this.projects = loaded.projects;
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

		// Async durability & PWA initialization
		void this.initDurabilityAndPwa(hadLocalStorage);

		const onBeforeInstallPrompt = (e: Event) => {
			e.preventDefault();
			this.deferredInstallPrompt = e as BeforeInstallPromptEvent;
			this.pwaInstallAvailable = true;
		};

		const onAppInstalled = () => {
			this.pwaInstalled = true;
			this.pwaInstallAvailable = false;
			this.deferredInstallPrompt = null;
			this.showToast('Ebb installed for offline use');
		};

		if (typeof window !== 'undefined') {
			this.pwaInstalled =
				window.matchMedia('(display-mode: standalone)').matches ||
				Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
			window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
			window.addEventListener('appinstalled', onAppInstalled);
		}

		// Periodically refresh clock for decay transitions and midnight Done Today reset
		this.clockTimer = setInterval(() => {
			this.tickNow();
		}, 60000);

		return () => {
			if (this.clockTimer) clearInterval(this.clockTimer);
			if (this.toastTimer) clearTimeout(this.toastTimer);
			if (this.fileWriteTimer) clearTimeout(this.fileWriteTimer);
			if (typeof window !== 'undefined') {
				window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
				window.removeEventListener('appinstalled', onAppInstalled);
			}
		};
	}

	private async initDurabilityAndPwa(hadLocalStorage: boolean) {
		// 1. If localStorage was cleared/evicted, transparently recover from IndexedDB mirror
		if (!hadLocalStorage) {
			const recovered = await loadStateFromIdb(new Date());
			if (recovered) {
				this.applyLoadedState(recovered);
				saveState(recovered);
				this.showToast('Recovered workspace from local IndexedDB backup');
			}
		}

		// 2. Request persistent storage from the browser
		this.browserPersistence = await requestBrowserPersistence();

		// 3. Check Service Worker offline readiness
		if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
			navigator.serviceWorker.ready
				.then(() => {
					this.serviceWorkerReady = true;
				})
				.catch(() => {
					this.serviceWorkerReady = false;
				});
		}

		// 4. Restore previously linked local file handle if File System Access API is supported
		if (!isFileSyncSupported()) {
			this.fileSyncStatus = 'unsupported';
			return;
		}

		const savedHandle = await loadFileHandleFromIdb();
		if (!savedHandle) {
			this.fileSyncStatus = 'unlinked';
			return;
		}

		this.syncFileHandle = savedHandle;
		this.linkedFileName = savedHandle.name;
		const perm = await queryFileReadWritePermission(savedHandle);
		if (perm === 'granted') {
			this.fileSyncStatus = 'connected';
		} else {
			this.fileSyncStatus = 'needs-permission';
		}
	}

	private applyLoadedState(next: EbbState) {
		const now = new Date();
		const { items: swept } = sweepCompost(next.items, next.settings, now);
		this.workspaces = next.workspaces;
		this.activeWorkspaceId = next.activeWorkspaceId;
		this.projects = next.projects;
		this.items = swept;
		this.settings = next.settings;
		this.theme = next.theme;
		this.activeNoteItemId = null;
		this.activeProjectId = null;
		this.applyThemeAttribute();
	}

	private getSnapshot(): EbbState {
		return {
			version: 3,
			workspaces: this.workspaces,
			activeWorkspaceId: this.activeWorkspaceId,
			projects: this.projects,
			items: this.items,
			settings: this.settings,
			theme: this.theme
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
		const snapshot = this.getSnapshot();
		saveState(snapshot);
		void saveStateToIdb(snapshot);
		this.scheduleFileSync();
	}

	private scheduleFileSync() {
		if (!this.syncFileHandle || this.fileSyncStatus !== 'connected') return;
		if (this.fileWriteTimer) clearTimeout(this.fileWriteTimer);
		this.fileWriteTimer = setTimeout(() => {
			void this.flushToLinkedFile(false);
		}, 450);
	}

	private async flushToLinkedFile(notify: boolean) {
		if (!this.syncFileHandle) return;
		try {
			this.fileSyncStatus = 'syncing';
			this.fileSyncError = null;
			await writeStateToFile(this.syncFileHandle, this.getSnapshot());
			this.fileSyncStatus = 'connected';
			this.lastFileSyncAt = new Date().toISOString();
			if (notify) {
				this.showToast(`Synced to ${this.linkedFileName}`);
			}
		} catch (err) {
			this.fileSyncStatus = 'error';
			this.fileSyncError =
				err instanceof Error ? err.message : 'Could not write to local file';
		}
	}

	// --- Local File Auto-Sync & PWA Actions ---

	async linkNewLocalFile() {
		if (!isFileSyncSupported()) {
			this.fileSyncStatus = 'unsupported';
			return;
		}
		const handle = await pickNewSyncFile();
		if (!handle) return;
		this.syncFileHandle = handle;
		this.linkedFileName = handle.name;
		await saveFileHandleToIdb(handle);
		await this.flushToLinkedFile(true);
	}

	async openExistingLocalFile() {
		if (!isFileSyncSupported()) {
			this.fileSyncStatus = 'unsupported';
			return;
		}
		const handle = await pickExistingSyncFile();
		if (!handle) return;

		const perm = await requestFileReadWritePermission(handle);
		if (perm !== 'granted') {
			this.showToast('File write permission was not granted');
			return;
		}

		try {
			const loaded = await readStateFromFile(handle, new Date());
			this.syncFileHandle = handle;
			this.linkedFileName = handle.name;
			await saveFileHandleToIdb(handle);

			if (loaded) {
				this.applyLoadedState(loaded);
				saveState(loaded);
				void saveStateToIdb(loaded);
				this.fileSyncStatus = 'connected';
				this.lastFileSyncAt = new Date().toISOString();
				this.fileSyncError = null;
				this.showToast(`Loaded & synced with ${handle.name}`);
			} else {
				// Empty file: write current state into it
				await this.flushToLinkedFile(true);
			}
		} catch {
			this.showToast('Could not read JSON from selected file');
		}
	}

	async reconnectLocalFile() {
		if (!this.syncFileHandle) return;
		const perm = await requestFileReadWritePermission(this.syncFileHandle);
		if (perm === 'granted') {
			this.fileSyncStatus = 'connected';
			this.fileSyncError = null;
			await this.flushToLinkedFile(true);
		} else {
			this.showToast('Permission needed to resume file sync');
		}
	}

	async pullFromLocalFile() {
		if (!this.syncFileHandle) return;
		const perm = await requestFileReadWritePermission(this.syncFileHandle);
		if (perm !== 'granted') {
			this.fileSyncStatus = 'needs-permission';
			return;
		}
		try {
			const loaded = await readStateFromFile(this.syncFileHandle, new Date());
			if (!loaded) {
				this.showToast('Linked file does not contain valid Ebb data');
				return;
			}
			this.applyLoadedState(loaded);
			saveState(loaded);
			void saveStateToIdb(loaded);
			this.fileSyncStatus = 'connected';
			this.lastFileSyncAt = new Date().toISOString();
			this.fileSyncError = null;
			this.showToast(`Pulled latest from ${this.linkedFileName}`);
		} catch {
			this.showToast('Failed to read from linked file');
		}
	}

	async syncToFileNow() {
		if (!this.syncFileHandle) return;
		const perm = await requestFileReadWritePermission(this.syncFileHandle);
		if (perm !== 'granted') {
			this.fileSyncStatus = 'needs-permission';
			return;
		}
		await this.flushToLinkedFile(true);
	}

	async unlinkLocalFile() {
		if (this.fileWriteTimer) clearTimeout(this.fileWriteTimer);
		this.syncFileHandle = null;
		this.linkedFileName = null;
		this.lastFileSyncAt = null;
		this.fileSyncError = null;
		this.fileSyncStatus = isFileSyncSupported() ? 'unlinked' : 'unsupported';
		await clearFileHandleFromIdb();
		this.showToast('Unlinked local file (your file was kept on disk)');
	}

	async installPwa() {
		if (!this.deferredInstallPrompt) return;
		await this.deferredInstallPrompt.prompt();
		const { outcome } = await this.deferredInstallPrompt.userChoice;
		if (outcome === 'accepted') {
			this.pwaInstallAvailable = false;
			this.deferredInstallPrompt = null;
		}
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
		this.activeProjectId = null;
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
		this.activeProjectId = null;
		this.pileOpen = false;
		this.projectsOpen = false;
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

		this.projects = this.projects.map((p) =>
			p.workspaceId === workspaceId ? { ...p, workspaceId: fallbackId } : p
		);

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
		this.activeProjectId = null;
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
				projectId: null, // Detach project from old workspace cleanly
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

	// --- Project Management ---

	createProject(name: string): Project | null {
		const trimmed = name.trim();
		if (!trimmed) return null;
		const nowIso = new Date().toISOString();
		const newProject: Project = {
			id: generateId(),
			workspaceId: this.activeWorkspaceId,
			name: trimmed,
			status: 'active',
			blockers: '',
			notes: null,
			includeInReceipt: Boolean(this.activeWorkspace?.enableReceipts),
			createdAt: nowIso,
			updatedAt: nowIso
		};
		this.projects = [...this.projects, newProject];
		this.persist();
		this.showToast(`Created project ${trimmed}`);
		return newProject;
	}

	updateProject(
		projectId: string,
		patch: Partial<Pick<Project, 'name' | 'status' | 'blockers' | 'notes' | 'includeInReceipt'>>
	) {
		const nowIso = new Date().toISOString();
		this.projects = this.projects.map((p) =>
			p.id === projectId
				? {
						...p,
						...patch,
						updatedAt: nowIso
					}
				: p
		);
		this.persist();
	}

	setProjectStatus(projectId: string, status: ProjectStatus) {
		this.updateProject(projectId, { status });
	}

	deleteProject(projectId: string) {
		const target = this.projects.find((p) => p.id === projectId);
		// Detach tasks cleanly without deleting them
		this.items = this.items.map((item) =>
			item.projectId === projectId ? { ...item, projectId: null } : item
		);
		this.projects = this.projects.filter((p) => p.id !== projectId);
		if (this.activeProjectId === projectId) {
			this.activeProjectId = null;
		}
		this.persist();
		if (target) {
			this.showToast(`Removed project ${target.name} (tasks kept)`);
		}
	}

	// --- Core Item Actions ---

	captureItem(opts: CaptureOptions): Item {
		const nowIso = new Date().toISOString();
		const newItem: Item = {
			id: generateId(),
			workspaceId: this.activeWorkspaceId,
			projectId: opts.projectId ?? null,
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
		} else if (newItem.projectId) {
			const pName = this.getProjectName(newItem.projectId);
			this.showToast(`Added to ${pName ?? 'project'}`);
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
						activeSlot: null,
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
				| 'projectId'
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

	openNotes(itemId: string, focusBreadcrumb = false) {
		this.noteFocusBreadcrumb = focusBreadcrumb;
		this.activeNoteItemId = itemId;
	}

	closeNotes() {
		this.activeNoteItemId = null;
		this.noteFocusBreadcrumb = false;
	}

	openPickOne(mode: 'any' | 'low' | 'shape' = 'any') {
		this.pickOneInitialMode = mode;
		this.pickOneOpen = true;
	}

	openPile(tab: 'pile' | 'composted' = 'pile') {
		this.projectsOpen = false;
		this.pileTab = tab;
		this.pileOpen = true;
	}

	closePile() {
		this.pileOpen = false;
	}

	openProjects() {
		this.pileOpen = false;
		this.projectsOpen = true;
	}

	closeProjects() {
		this.projectsOpen = false;
	}

	goToActive3() {
		this.pileOpen = false;
		this.projectsOpen = false;
	}

	openProjectDetail(projectId: string) {
		this.activeProjectId = projectId;
	}

	closeProjectDetail() {
		this.activeProjectId = null;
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
				const projName = this.getProjectName(item.projectId) ?? '';
				const haystack = [
					item.text,
					item.breadcrumb ?? '',
					item.notes ?? '',
					item.contextCue ?? '',
					projName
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
			version: 3,
			workspaces: this.workspaces,
			activeWorkspaceId: this.activeWorkspaceId,
			projects: this.projects,
			items: this.items,
			settings: this.settings,
			theme: this.theme
		};
		return JSON.stringify(snapshot, null, 2);
	}

	getExportMarkdown(): string {
		return exportStateAsMarkdown({
			version: 3,
			workspaces: this.workspaces,
			activeWorkspaceId: this.activeWorkspaceId,
			projects: this.projects,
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
			this.projects = normalized.projects;
			this.items = normalized.items;
			this.settings = normalized.settings;
			this.theme = normalized.theme;
			this.activeNoteItemId = null;
			this.activeProjectId = null;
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
		this.projects = seed.projects;
		this.items = seed.items;
		this.settings = seed.settings;
		this.activeNoteItemId = null;
		this.activeProjectId = null;
		this.persist();
		this.showToast('Sample Work & Personal tides loaded');
	}

	clearToEmptySlate() {
		const empty = createEmptyState(new Date());
		this.workspaces = empty.workspaces;
		this.activeWorkspaceId = empty.activeWorkspaceId;
		this.projects = empty.projects;
		this.items = empty.items;
		this.settings = empty.settings;
		this.activeNoteItemId = null;
		this.activeProjectId = null;
		this.persist();
		this.showToast('Cleared to open slates');
	}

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
