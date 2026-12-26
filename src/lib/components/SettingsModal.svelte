<script lang="ts">
	import {
		X,
		Download,
		Upload,
		FileText,
		Waves,
		RotateCcw,
		Trash2,
		Plus,
		ReceiptText,
		HardDrive,
		FolderOpen,
		RefreshCw,
		Unlink,
		ShieldCheck,
		Smartphone
	} from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';

	let fileInputEl: HTMLInputElement | null = $state(null);
	let newWorkspaceName = $state('');

	function formatSyncTime(iso: string | null): string {
		if (!iso) return '';
		return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
	}

	function handleAddWorkspace() {
		if (!newWorkspaceName.trim()) return;
		ebb.createWorkspace(newWorkspaceName, false);
		newWorkspaceName = '';
	}

	function downloadFile(filename: string, content: string, mime: string) {
		const blob = new Blob([content], { type: mime });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = filename;
		a.click();
		URL.revokeObjectURL(url);
	}

	function handleExportJson() {
		const date = new Date().toISOString().slice(0, 10);
		downloadFile(`ebb-backup-${date}.json`, ebb.getExportJson(), 'application/json');
		ebb.showToast('JSON backup downloaded');
	}

	function handleExportMarkdown() {
		const date = new Date().toISOString().slice(0, 10);
		downloadFile(`ebb-export-${date}.md`, ebb.getExportMarkdown(), 'text/markdown');
		ebb.showToast('Markdown export downloaded');
	}

	function handleImportFile(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			if (typeof reader.result === 'string') {
				const ok = ebb.importJson(reader.result);
				if (!ok) ebb.showToast('Could not read backup file');
			}
		};
		reader.readAsText(file);
		input.value = '';
	}
</script>

{#if ebb.settingsOpen}
	<div
		class="modal-backdrop"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) ebb.settingsOpen = false;
		}}
	>
		<div
			id="settings-modal"
			class="settings-modal"
			role="dialog"
			aria-modal="true"
			aria-label="Ebb settings"
		>
			<div class="settings-head">
				<h2>Workspaces &amp; Tide</h2>
				<button
					type="button"
					class="icon-close"
					aria-label="Close settings"
					onclick={() => (ebb.settingsOpen = false)}
				>
					<X size={18} />
				</button>
			</div>

			<div class="settings-body">
				<div class="setting-block">
					<div class="setting-row">
						<span>Workspaces</span>
						<span class="setting-val">Separate tides</span>
					</div>
					<p class="setting-desc">
						Each workspace keeps its own Hard Anchors, Active 3 slots, Pile, Compost, and absence
						timer so Work and Personal never bleed into each other.
					</p>

					<div class="ws-list">
						{#each ebb.workspaces as ws (ws.id)}
							<div class="ws-item">
								<input
									type="text"
									class="ws-name-input"
									value={ws.name}
									aria-label={`Workspace name for ${ws.name}`}
									onchange={(e) => ebb.renameWorkspace(ws.id, e.currentTarget.value)}
								/>

								<button
									type="button"
									class={['ws-receipt-toggle', ws.enableReceipts && 'enabled']}
									title="Enable weekly/biweekly Status Receipts for this workspace"
									onclick={() => ebb.toggleWorkspaceReceipts(ws.id)}
								>
									<ReceiptText size={13} />
									<span>Receipts</span>
								</button>

								{#if ebb.workspaces.length > 1}
									<button
										type="button"
										class="ws-remove-btn"
										title={`Remove ${ws.name} (items move safely to another workspace)`}
										aria-label={`Remove ${ws.name}`}
										onclick={() => ebb.deleteWorkspace(ws.id)}
									>
										<Trash2 size={13} />
									</button>
								{/if}
							</div>
						{/each}
					</div>

					<form
						class="ws-add-row"
						onsubmit={(e) => {
							e.preventDefault();
							handleAddWorkspace();
						}}
					>
						<input
							id="new-workspace-input"
							type="text"
							class="ws-add-input"
							bind:value={newWorkspaceName}
							placeholder="Add a workspace (e.g. Side Project, Home)…"
						/>
						<button type="submit" id="add-workspace-btn" class="btn-subtle">
							<Plus size={14} />
							<span>Add</span>
						</button>
					</form>
				</div>

				<div class="setting-block subtle-block">
					<div class="setting-row">
						<label for="decay-days-range">Soft item shelf life</label>
						<span class="setting-val">{ebb.settings.decayDays} days</span>
					</div>
					<input
						id="decay-days-range"
						type="range"
						min="7"
						max="14"
						step="1"
						value={ebb.settings.decayDays}
						oninput={(e) =>
							ebb.updateSettings({ decayDays: parseInt(e.currentTarget.value, 10) })}
					/>
					<p class="setting-desc">
						Untouched soft items in The Pile settle toward the bottom with a calm shelf-life gauge
						and silently compost after this many days. Editing notes refreshes the clock.
					</p>
				</div>

				<div class="setting-block">
					<div class="setting-row">
						<label for="amnesia-days-range">Fresh slate after absence</label>
						<span class="setting-val">{ebb.settings.amnesiaDays} days</span>
					</div>
					<input
						id="amnesia-days-range"
						type="range"
						min="3"
						max="21"
						step="1"
						value={ebb.settings.amnesiaDays}
						oninput={(e) =>
							ebb.updateSettings({ amnesiaDays: parseInt(e.currentTarget.value, 10) })}
					/>
					<p class="setting-desc">
						When you return to a workspace after being away for at least this long, Ebb offers to
						sweep its stale soft items cleanly into Compost with zero guilt.
					</p>
				</div>

				<div class="setting-block subtle-block">
					<div class="setting-row">
						<span>Local file auto-sync</span>
						<span class="setting-val">
							{#if ebb.fileSyncStatus === 'connected' || ebb.fileSyncStatus === 'syncing'}
								Synced · {ebb.linkedFileName}
							{:else if ebb.fileSyncStatus === 'needs-permission'}
								Reconnect · {ebb.linkedFileName}
							{:else if ebb.fileSyncStatus === 'unsupported'}
								Browser fallback
							{:else}
								Not linked
							{/if}
						</span>
					</div>

					<p class="setting-desc">
						Link Ebb to a real JSON file on disk (e.g. inside iCloud Drive, Dropbox, Syncthing, or
						Documents) so every change writes straight to disk and browser eviction can't lose your
						data.
					</p>

					{#if ebb.fileSyncStatus === 'connected' || ebb.fileSyncStatus === 'syncing'}
						<div class="sync-status-card connected">
							<div class="sync-card-info">
								<HardDrive size={15} />
								<div>
									<strong>{ebb.linkedFileName}</strong>
									<span class="sync-sub">
										{#if ebb.fileSyncStatus === 'syncing'}
											Writing to disk…
										{:else if ebb.lastFileSyncAt}
											Auto-sync active · last saved {formatSyncTime(ebb.lastFileSyncAt)}
										{:else}
											Auto-sync active · writes on every change
										{/if}
									</span>
								</div>
							</div>
							<div class="btn-row">
								<button
									type="button"
									id="file-sync-now-btn"
									class="btn-subtle"
									onclick={() => ebb.syncToFileNow()}
								>
									<RefreshCw size={13} />
									<span>Sync now</span>
								</button>
								<button
									type="button"
									id="file-pull-btn"
									class="btn-subtle"
									onclick={() => ebb.pullFromLocalFile()}
								>
									<Download size={13} />
									<span>Pull from file</span>
								</button>
								<button
									type="button"
									id="file-unlink-btn"
									class="btn-ghost"
									onclick={() => ebb.unlinkLocalFile()}
								>
									<Unlink size={13} />
									<span>Unlink</span>
								</button>
							</div>
						</div>
					{:else if ebb.fileSyncStatus === 'needs-permission'}
						<div class="sync-status-card prompt">
							<div class="sync-card-info">
								<HardDrive size={15} />
								<div>
									<strong>{ebb.linkedFileName}</strong>
									<span class="sync-sub">
										Browsers ask for 1-click confirmation after restart to resume writing.
									</span>
								</div>
							</div>
							<div class="btn-row">
								<button
									type="button"
									id="file-reconnect-btn"
									class="btn-primary"
									onclick={() => ebb.reconnectLocalFile()}
								>
									<RefreshCw size={13} />
									<span>Reconnect file</span>
								</button>
								<button
									type="button"
									class="btn-subtle"
									onclick={() => ebb.pullFromLocalFile()}
								>
									<Download size={13} />
									<span>Pull from file</span>
								</button>
								<button type="button" class="btn-ghost" onclick={() => ebb.unlinkLocalFile()}>
									<Unlink size={13} />
									<span>Unlink</span>
								</button>
							</div>
						</div>
					{:else if ebb.fileSyncStatus === 'unsupported'}
						<p class="unsupported-note">
							This browser doesn't support persistent local file handles (available on desktop
							Chrome, Edge, Brave, and Arc). IndexedDB mirroring, PWA install, and manual JSON
							backups remain active below.
						</p>
					{:else}
						<div class="btn-row">
							<button
								type="button"
								id="link-new-file-btn"
								class="btn-primary"
								onclick={() => ebb.linkNewLocalFile()}
							>
								<HardDrive size={14} />
								<span>Link new file</span>
							</button>
							<button
								type="button"
								id="open-existing-file-btn"
								class="btn-subtle"
								onclick={() => ebb.openExistingLocalFile()}
							>
								<FolderOpen size={14} />
								<span>Open existing file</span>
							</button>
						</div>
					{/if}

					{#if ebb.fileSyncError}
						<p class="sync-error">{ebb.fileSyncError}</p>
					{/if}

					<div class="durability-pills">
						<span
							class={['durability-pill', ebb.browserPersistence === 'persisted' && 'good']}
							title="Browser persistent storage status + IndexedDB mirror"
						>
							<ShieldCheck size={13} />
							{#if ebb.browserPersistence === 'persisted'}
								Browser storage: Persistent + IndexedDB mirror
							{:else}
								Browser storage: IndexedDB mirror active
							{/if}
						</span>

						<span class={['durability-pill', (ebb.serviceWorkerReady || ebb.pwaInstalled) && 'good']}>
							<Smartphone size={13} />
							{#if ebb.pwaInstalled}
								Installed PWA · Offline-ready
							{:else if ebb.serviceWorkerReady}
								PWA offline cache ready
							{:else}
								PWA installable
							{/if}
						</span>

						{#if ebb.pwaInstallAvailable && !ebb.pwaInstalled}
							<button
								type="button"
								id="install-pwa-btn"
								class="btn-subtle"
								onclick={() => ebb.installPwa()}
							>
								<Smartphone size={13} />
								<span>Install Ebb app</span>
							</button>
						{/if}
					</div>
				</div>

				<div class="setting-block subtle-block">
					<div class="setting-row">
						<span>Manual exports &amp; restore</span>
					</div>
					<div class="btn-row">
						<button type="button" class="btn-subtle" onclick={handleExportJson}>
							<Download size={14} />
							<span>Export JSON</span>
						</button>
						<button type="button" class="btn-subtle" onclick={handleExportMarkdown}>
							<FileText size={14} />
							<span>Export Markdown</span>
						</button>
						<button type="button" class="btn-subtle" onclick={() => fileInputEl?.click()}>
							<Upload size={14} />
							<span>Import JSON</span>
						</button>
						<input
							bind:this={fileInputEl}
							type="file"
							accept="application/json"
							style="display: none;"
							onchange={handleImportFile}
						/>
					</div>
				</div>

				<div class="setting-block subtle-block">
					<div class="setting-row">
						<span>Explore Ebb's tide ({ebb.activeWorkspace.name})</span>
					</div>
					<div class="btn-row">
						<button
							type="button"
							id="preview-absence-btn"
							class="btn-subtle"
							onclick={() => ebb.previewAbsence(ebb.settings.amnesiaDays + 1)}
						>
							<Waves size={14} />
							<span>Preview returning after {ebb.settings.amnesiaDays + 1}d</span>
						</button>
						<button type="button" class="btn-subtle" onclick={() => ebb.resetToSampleData()}>
							<RotateCcw size={14} />
							<span>Load sample tides</span>
						</button>
						<button type="button" class="btn-ghost" onclick={() => ebb.clearToEmptySlate()}>
							<Trash2 size={14} />
							<span>Empty slate</span>
						</button>
					</div>
				</div>

				<div class="shortcuts-note">
					<strong>Optional shortcuts:</strong> Press <span class="kbd-hint">/</span> or
					<span class="kbd-hint">⌘K</span> to capture · <span class="kbd-hint">Alt+1</span> /
					<span class="kbd-hint">Alt+2</span> to switch workspaces · Type <code>!low</code>,
					<code>!focus</code>, or <code>~context</code> inline.
				</div>
			</div>
		</div>
	</div>
{/if}

<style>
	.modal-backdrop {
		position: fixed;
		inset: 0;
		z-index: 70;
		background: var(--bg-overlay);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 20px;
		animation: fadeIn 150ms var(--ease-calm);
	}

	.settings-modal {
		width: min(540px, 100%);
		max-height: 88vh;
		overflow-y: auto;
		background: var(--bg-surface);
		border: 1px solid var(--border-hairline);
		border-radius: var(--radius-xl);
		box-shadow: var(--shadow-modal);
		animation: riseIn 180ms var(--ease-calm);
	}

	.settings-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 16px 22px;
		border-bottom: 1px solid var(--border-hairline);
	}

	.settings-head h2 {
		margin: 0;
		font-family: var(--font-serif);
		font-size: 1.32rem;
		font-weight: 500;
	}

	.icon-close {
		width: 30px;
		height: 30px;
		border-radius: var(--radius-sm);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--ink-muted);
	}

	.icon-close:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.settings-body {
		padding: 18px 22px 22px;
		display: flex;
		flex-direction: column;
		gap: 18px;
	}

	.setting-block {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.subtle-block {
		padding-top: 14px;
		border-top: 1px solid var(--border-hairline);
	}

	.setting-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-size: 0.9rem;
		font-weight: 500;
		color: var(--ink-primary);
	}

	.setting-val {
		font-family: var(--font-mono);
		font-size: 0.8rem;
		color: var(--accent);
	}

	.ws-list {
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin-top: 2px;
	}

	.ws-item {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 6px 8px;
		border-radius: var(--radius-md);
		background: var(--bg-canvas);
		border: 1px solid var(--border-hairline);
	}

	.ws-name-input {
		flex: 1;
		border: none;
		background: transparent;
		font-size: 0.88rem;
		font-weight: 500;
		color: var(--ink-primary);
		outline: none;
		padding: 2px 4px;
		min-width: 0;
	}

	.ws-name-input:focus {
		background: var(--bg-surface);
		border-radius: 4px;
	}

	.ws-receipt-toggle {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 4px 9px;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--ink-muted);
		background: var(--bg-surface);
		border: 1px solid var(--border-hairline);
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			color 140ms ease;
	}

	.ws-receipt-toggle.enabled {
		background: var(--accent-tint);
		border-color: var(--accent);
		color: var(--accent);
	}

	.ws-remove-btn {
		width: 26px;
		height: 26px;
		border-radius: var(--radius-sm);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--ink-muted);
	}

	.ws-remove-btn:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.ws-add-row {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 2px;
	}

	.ws-add-input {
		flex: 1;
		padding: 7px 11px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--border-hairline);
		background: var(--bg-canvas);
		font-size: 0.84rem;
		color: var(--ink-primary);
		outline: none;
	}

	.ws-add-input:focus {
		border-color: var(--accent);
	}

	input[type='range'] {
		width: 100%;
		accent-color: var(--accent);
		cursor: pointer;
	}

	.setting-desc {
		margin: 0;
		font-size: 0.8rem;
		color: var(--ink-muted);
		line-height: 1.5;
	}

	.btn-row {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}

	.sync-status-card {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 12px 14px;
		border-radius: var(--radius-md);
		background: var(--bg-canvas);
		border: 1px solid var(--border-hairline);
	}

	.sync-status-card.connected {
		border-color: var(--sage-ink);
	}

	.sync-status-card.prompt {
		background: var(--anchor-surface);
		border-color: var(--anchor-border);
	}

	.sync-card-info {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		color: var(--ink-primary);
		font-size: 0.86rem;
	}

	.sync-card-info strong {
		display: block;
		font-family: var(--font-mono);
		font-size: 0.82rem;
	}

	.sync-sub {
		display: block;
		font-size: 0.78rem;
		color: var(--ink-muted);
		margin-top: 2px;
	}

	.unsupported-note {
		margin: 0;
		font-size: 0.79rem;
		color: var(--ink-muted);
		padding: 9px 11px;
		border-radius: var(--radius-sm);
		background: var(--bg-canvas);
		border: 1px dashed var(--border-dashed);
	}

	.sync-error {
		margin: 0;
		font-size: 0.79rem;
		color: var(--anchor-ink);
	}

	.durability-pills {
		display: flex;
		align-items: center;
		gap: 7px;
		flex-wrap: wrap;
		margin-top: 4px;
	}

	.durability-pill {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 4px 9px;
		border-radius: 999px;
		font-size: 0.74rem;
		color: var(--ink-secondary);
		background: var(--bg-canvas);
		border: 1px solid var(--border-hairline);
	}

	.durability-pill.good {
		background: var(--sage-pill);
		border-color: transparent;
		color: var(--sage-ink);
	}

	.shortcuts-note {
		font-size: 0.79rem;
		line-height: 1.65;
		color: var(--ink-secondary);
		background: var(--bg-canvas);
		border: 1px solid var(--border-hairline);
		border-radius: var(--radius-md);
		padding: 11px 13px;
	}

	.shortcuts-note code {
		font-family: var(--font-mono);
		font-size: 0.76rem;
		padding: 1px 4px;
		border-radius: 4px;
		background: var(--bg-recessed);
	}
</style>
