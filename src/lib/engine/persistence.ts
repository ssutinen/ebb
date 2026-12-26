import type { EbbState } from '../types';
import { normalizeState } from './storage';

const IDB_NAME = 'ebb-persistence-v1';
const IDB_STORE = 'kv';
const KEY_STATE_MIRROR = 'state-mirror';
const KEY_FILE_HANDLE = 'sync-file-handle';

export type FileSyncStatus =
	| 'unsupported'
	| 'unlinked'
	| 'needs-permission'
	| 'connected'
	| 'syncing'
	| 'error';

export type BrowserPersistenceStatus = 'unknown' | 'persisted' | 'evictable';

// Lightweight File System Access API typings (not always present in base DOM lib)
export interface WritableFileStreamLike {
	write(data: string): Promise<void>;
	close(): Promise<void>;
}

export interface FileHandleLike {
	name: string;
	getFile(): Promise<File>;
	createWritable(): Promise<WritableFileStreamLike>;
	queryPermission?: (descriptor: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
	requestPermission?: (descriptor: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
}

interface WindowWithFS {
	showSaveFilePicker?: (options?: {
		suggestedName?: string;
		types?: Array<{ description: string; accept: Record<string, string[]> }>;
	}) => Promise<FileHandleLike>;
	showOpenFilePicker?: (options?: {
		multiple?: boolean;
		types?: Array<{ description: string; accept: Record<string, string[]> }>;
	}) => Promise<FileHandleLike[]>;
}

const JSON_FILE_TYPES = [
	{
		description: 'Ebb Workspace Backup (JSON)',
		accept: { 'application/json': ['.json'] }
	}
];

export function isFileSyncSupported(): boolean {
	if (typeof window === 'undefined') return false;
	const win = window as unknown as WindowWithFS;
	return typeof win.showSaveFilePicker === 'function' && typeof win.showOpenFilePicker === 'function';
}

function openIdb(): Promise<IDBDatabase | null> {
	if (typeof indexedDB === 'undefined') return Promise.resolve(null);
	return new Promise((resolve) => {
		try {
			const req = indexedDB.open(IDB_NAME, 1);
			req.onupgradeneeded = () => {
				const db = req.result;
				if (!db.objectStoreNames.contains(IDB_STORE)) {
					db.createObjectStore(IDB_STORE);
				}
			};
			req.onsuccess = () => resolve(req.result);
			req.onerror = () => resolve(null);
		} catch {
			resolve(null);
		}
	});
}

async function idbGet<T>(key: string): Promise<T | null> {
	const db = await openIdb();
	if (!db) return null;
	return new Promise((resolve) => {
		try {
			const tx = db.transaction(IDB_STORE, 'readonly');
			const req = tx.objectStore(IDB_STORE).get(key);
			req.onsuccess = () => resolve((req.result as T) ?? null);
			req.onerror = () => resolve(null);
		} catch {
			resolve(null);
		}
	});
}

async function idbSet(key: string, value: unknown): Promise<void> {
	const db = await openIdb();
	if (!db) return;
	return new Promise((resolve) => {
		try {
			const tx = db.transaction(IDB_STORE, 'readwrite');
			tx.objectStore(IDB_STORE).put(value, key);
			tx.oncomplete = () => resolve();
			tx.onerror = () => resolve();
		} catch {
			resolve();
		}
	});
}

async function idbDelete(key: string): Promise<void> {
	const db = await openIdb();
	if (!db) return;
	return new Promise((resolve) => {
		try {
			const tx = db.transaction(IDB_STORE, 'readwrite');
			tx.objectStore(IDB_STORE).delete(key);
			tx.oncomplete = () => resolve();
			tx.onerror = () => resolve();
		} catch {
			resolve();
		}
	});
}

// --- IndexedDB State Mirror (Redundant backup alongside localStorage) ---

export async function saveStateToIdb(state: EbbState): Promise<void> {
	await idbSet(KEY_STATE_MIRROR, state);
}

export async function loadStateFromIdb(now: Date = new Date()): Promise<EbbState | null> {
	const raw = await idbGet<Record<string, unknown>>(KEY_STATE_MIRROR);
	if (!raw || !Array.isArray(raw.items)) return null;
	return normalizeState(raw, now);
}

// --- Browser Persistent Storage Hardening ---

export async function requestBrowserPersistence(): Promise<BrowserPersistenceStatus> {
	if (typeof navigator === 'undefined' || !navigator.storage) return 'unknown';
	try {
		const alreadyPersisted =
			typeof navigator.storage.persisted === 'function'
				? await navigator.storage.persisted()
				: false;
		if (alreadyPersisted) return 'persisted';
		if (typeof navigator.storage.persist === 'function') {
			const granted = await navigator.storage.persist();
			return granted ? 'persisted' : 'evictable';
		}
		return 'evictable';
	} catch {
		return 'unknown';
	}
}

// --- Local File Auto-Sync (File System Access API) ---

export async function saveFileHandleToIdb(handle: FileHandleLike): Promise<void> {
	await idbSet(KEY_FILE_HANDLE, handle);
}

export async function loadFileHandleFromIdb(): Promise<FileHandleLike | null> {
	return idbGet<FileHandleLike>(KEY_FILE_HANDLE);
}

export async function clearFileHandleFromIdb(): Promise<void> {
	await idbDelete(KEY_FILE_HANDLE);
}

export async function queryFileReadWritePermission(
	handle: FileHandleLike
): Promise<PermissionState> {
	if (typeof handle.queryPermission !== 'function') return 'granted';
	try {
		return await handle.queryPermission({ mode: 'readwrite' });
	} catch {
		return 'prompt';
	}
}

export async function requestFileReadWritePermission(
	handle: FileHandleLike
): Promise<PermissionState> {
	if (typeof handle.requestPermission !== 'function') return 'granted';
	try {
		return await handle.requestPermission({ mode: 'readwrite' });
	} catch {
		return 'denied';
	}
}

export async function pickNewSyncFile(): Promise<FileHandleLike | null> {
	if (!isFileSyncSupported()) return null;
	try {
		const win = window as unknown as WindowWithFS;
		const handle = await win.showSaveFilePicker!({
			suggestedName: 'ebb-data.json',
			types: JSON_FILE_TYPES
		});
		return handle;
	} catch {
		// User cancelled picker
		return null;
	}
}

export async function pickExistingSyncFile(): Promise<FileHandleLike | null> {
	if (!isFileSyncSupported()) return null;
	try {
		const win = window as unknown as WindowWithFS;
		const handles = await win.showOpenFilePicker!({
			multiple: false,
			types: JSON_FILE_TYPES
		});
		return handles[0] ?? null;
	} catch {
		// User cancelled picker
		return null;
	}
}

export async function writeStateToFile(handle: FileHandleLike, state: EbbState): Promise<void> {
	const writable = await handle.createWritable();
	await writable.write(JSON.stringify(state, null, 2));
	await writable.close();
}

export async function readStateFromFile(
	handle: FileHandleLike,
	now: Date = new Date()
): Promise<EbbState | null> {
	const file = await handle.getFile();
	const text = await file.text();
	if (!text.trim()) return null;
	const parsed = JSON.parse(text);
	if (!parsed || !Array.isArray(parsed.items)) return null;
	return normalizeState(parsed, now);
}
