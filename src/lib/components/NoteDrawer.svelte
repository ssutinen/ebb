<script lang="ts">
	import {
		ArrowLeft,
		Check,
		ArrowUpRight,
		RotateCcw,
		Wind,
		Anchor,
		BatteryLow,
		Zap,
		ReceiptText,
		Trash2,
		PenLine
	} from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';
	import { needsShaping } from '../engine/slots';
	import InlineMarkdownEditor from './InlineMarkdownEditor.svelte';
	import type { EnergyLevel } from '../types';

	const item = $derived(ebb.activeNoteItem);
	const itemNeedsShaping = $derived(
		item ? needsShaping(item, ebb.settings, ebb.now) : false
	);
	let breadcrumbInputEl: HTMLInputElement | null = $state(null);

	$effect(() => {
		if (item && ebb.noteFocusBreadcrumb && breadcrumbInputEl) {
			breadcrumbInputEl.focus();
		}
	});

	function toDatetimeLocalValue(iso: string | null): string {
		if (!iso) return '';
		const d = new Date(iso);
		if (Number.isNaN(d.getTime())) return '';
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
	}

	function handleDeadlineChange(value: string) {
		if (!item) return;
		if (!value) {
			ebb.updateItem(item.id, { kind: 'soft', deadlineAt: null });
			return;
		}
		const parsed = new Date(value);
		if (!Number.isNaN(parsed.getTime())) {
			ebb.updateItem(item.id, { kind: 'anchor', deadlineAt: parsed.toISOString() });
		}
	}

	function toggleAnchorKind() {
		if (!item) return;
		if (item.kind === 'anchor') {
			ebb.updateItem(item.id, { kind: 'soft', deadlineAt: null });
		} else {
			const tomorrow = new Date(Date.now() + 24 * 3600000);
			tomorrow.setMinutes(0, 0, 0);
			ebb.updateItem(item.id, { kind: 'anchor', deadlineAt: tomorrow.toISOString() });
		}
	}

	function setEnergy(level: EnergyLevel) {
		if (!item) return;
		ebb.updateItem(item.id, { energy: item.energy === level ? null : level });
	}
</script>

{#if item}
	<div
		id="item-note-drawer"
		class="focus-canvas"
		role="dialog"
		aria-modal="true"
		aria-label="Focused task workspace"
	>
		<div class="focus-shell">
			<header class="focus-topbar">
				<div class="topbar-left">
					<button
						type="button"
						id="close-note-drawer"
						class="back-btn"
						onclick={() => ebb.closeNotes()}
					>
						<ArrowLeft size={15} />
						<span>{ebb.pileOpen ? 'Back to The Pile' : 'Back to Active 3'}</span>
						<span class="kbd-hint">Esc</span>
					</button>

					<span class="status-divider" aria-hidden="true">·</span>

					<span class="focus-status-pill">
						{#if item.status === 'active'}
							Slot 0{item.activeSlot}
						{:else if item.status === 'pile'}
							The Pile
						{:else if item.status === 'composted'}
							Composted
						{:else}
							Completed
						{/if}
					</span>

					{#if item.kind === 'anchor'}
						<span class="chip chip-anchor">
							<Anchor size={11} />
							Hard Anchor
						</span>
					{/if}
				</div>

				<div class="topbar-actions">
					{#if item.status === 'composted'}
						<button
							type="button"
							class="btn-subtle"
							onclick={() => ebb.rescueItem(item.id, false)}
						>
							<RotateCcw size={14} />
							<span>Rescue</span>
						</button>
					{:else if item.status === 'pile'}
						<button
							type="button"
							class="btn-subtle"
							onclick={() => ebb.requestPromoteToActive(item.id)}
						>
							<ArrowUpRight size={14} />
							<span>Pull into Active</span>
						</button>
					{/if}

					{#if item.status !== 'done'}
						<button
							type="button"
							class="btn-primary"
							onclick={() => {
								ebb.markDone(item.id);
								ebb.closeNotes();
							}}
						>
							<Check size={14} />
							<span>Done</span>
						</button>
					{/if}
				</div>
			</header>

			<div class="focus-scroll">
				<div class="focus-sheet">
					<input
						type="text"
						id="note-item-title"
						class="title-input"
						value={item.text}
						aria-label="Item title"
						oninput={(e) => ebb.updateItem(item.id, { text: e.currentTarget.value })}
					/>

					{#if itemNeedsShaping}
						<div class="shaping-cue" role="note">
							<PenLine size={14} />
							<span>
								{#if item.bounceCount >= 2}
									Stepped past {item.bounceCount}× — jotting a tiny first step or a couple rough
									notes here often unlocks it.
								{:else}
									Quick capture with no details yet — drop a link, a few bullets, or a 1-line first
									step to keep it buoyant.
								{/if}
							</span>
						</div>
					{/if}

					<div class="breadcrumb-box">
						<label for="note-breadcrumb-input" class="field-label">
							Breadcrumb <span class="label-hint">· 1-line cue shown on card &amp; status receipts</span>
						</label>
						<input
							bind:this={breadcrumbInputEl}
							id="note-breadcrumb-input"
							type="text"
							class="breadcrumb-input"
							value={item.breadcrumb ?? ''}
							placeholder="Where did you leave off? e.g. Waiting on Alex's schema sign-off"
							oninput={(e) =>
								ebb.updateItem(item.id, {
									breadcrumb: e.currentTarget.value.trim() ? e.currentTarget.value : null
								})}
						/>
					</div>

					<div class="notes-surface">
						<div class="notes-label-row">
							<span class="field-label">
								Notes <span class="label-hint">· live Markdown, kept private from receipts</span>
							</span>
						</div>

						<InlineMarkdownEditor
							itemKey={item.id}
							value={item.notes ?? ''}
							onchange={(md) => ebb.updateItem(item.id, { notes: md || null })}
						/>
					</div>

					<footer class="sheet-meta">
						<div class="meta-group">
							<button
								type="button"
								class={['meta-toggle', item.energy === 'low' && 'active-low']}
								onclick={() => setEnergy('low')}
							>
								<BatteryLow size={14} />
								<span>Low Battery</span>
							</button>

							<button
								type="button"
								class={['meta-toggle', item.energy === 'focus' && 'active-focus']}
								onclick={() => setEnergy('focus')}
							>
								<Zap size={13} />
								<span>Focus</span>
							</button>

							{#if ebb.activeWorkspace?.enableReceipts}
								<button
									type="button"
									class={['meta-toggle', item.includeInReceipt && 'active-accent']}
									onclick={() =>
										ebb.updateItem(item.id, { includeInReceipt: !item.includeInReceipt })}
								>
									<ReceiptText size={13} />
									<span>In receipt</span>
								</button>
							{/if}

							<button
								type="button"
								class={['meta-toggle', item.kind === 'anchor' && 'active-anchor']}
								onclick={toggleAnchorKind}
							>
								<Anchor size={13} />
								<span>Hard deadline</span>
							</button>
						</div>

						<div class="meta-secondary">
							<input
								type="text"
								class="context-input"
								value={item.contextCue ?? ''}
								placeholder="Context cue (e.g. at desk)"
								aria-label="Context cue"
								oninput={(e) =>
									ebb.updateItem(item.id, {
										contextCue: e.currentTarget.value.trim() ? e.currentTarget.value : null
									})}
							/>

							{#if ebb.workspaceProjects.length > 0}
								<select
									id="note-project-select"
									class="workspace-select"
									aria-label="Project"
									value={item.projectId ?? ''}
									onchange={(e) =>
										ebb.updateItem(item.id, {
											projectId: e.currentTarget.value || null
										})}
								>
									<option value="">Project: None</option>
									{#each ebb.workspaceProjects as proj (proj.id)}
										<option value={proj.id}>Project: {proj.name}</option>
									{/each}
								</select>
							{/if}

							{#if ebb.workspaces.length > 1}
								<select
									class="workspace-select"
									aria-label="Workspace"
									value={item.workspaceId}
									onchange={(e) => ebb.moveItemToWorkspace(item.id, e.currentTarget.value)}
								>
									{#each ebb.workspaces as ws (ws.id)}
										<option value={ws.id}>Workspace: {ws.name}</option>
									{/each}
								</select>
							{/if}

							{#if item.kind === 'anchor'}
								<input
									type="datetime-local"
									class="deadline-input"
									value={toDatetimeLocalValue(item.deadlineAt)}
									aria-label="Hard deadline date and time"
									onchange={(e) => handleDeadlineChange(e.currentTarget.value)}
								/>
							{/if}

							{#if item.status !== 'composted'}
								<button
									type="button"
									class="quiet-danger"
									title="Quietly move to Compost"
									onclick={() => ebb.dropItem(item.id)}
								>
									<Wind size={14} />
									<span>Compost</span>
								</button>
							{:else}
								<button
									type="button"
									class="quiet-danger"
									title="Delete permanently"
									onclick={() => ebb.deleteItemPermanently(item.id)}
								>
									<Trash2 size={14} />
									<span>Delete</span>
								</button>
							{/if}
						</div>
					</footer>
				</div>
			</div>
		</div>
	</div>
{/if}

<style>
	.focus-canvas {
		position: fixed;
		inset: 0;
		z-index: 60;
		background-color: var(--bg-canvas);
		background-image:
			radial-gradient(ellipse 80% 50% at 50% -10%, var(--bg-canvas-accent), transparent 70%),
			radial-gradient(ellipse 60% 40% at 90% 100%, var(--accent-tint), transparent 65%);
		display: flex;
		flex-direction: column;
		animation: fadeIn 180ms var(--ease-calm);
	}

	.focus-shell {
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: column;
	}

	.focus-topbar {
		width: 100%;
		max-width: 840px;
		margin: 0 auto;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 18px 24px 12px;
		flex-wrap: wrap;
	}

	.topbar-left {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}

	.back-btn {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		padding: 6px 10px 6px 8px;
		border-radius: var(--radius-sm);
		font-size: 0.85rem;
		font-weight: 500;
		color: var(--ink-secondary);
		transition:
			background-color 140ms var(--ease-calm),
			color 140ms var(--ease-calm);
	}

	.back-btn:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.status-divider {
		color: var(--border-strong);
	}

	.focus-status-pill {
		font-family: var(--font-mono);
		font-size: 0.74rem;
		color: var(--ink-muted);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.topbar-actions {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.focus-scroll {
		flex: 1;
		overflow-y: auto;
		padding: 8px 24px 48px;
	}

	.focus-sheet {
		width: 100%;
		max-width: 792px;
		margin: 0 auto;
		background: var(--bg-surface);
		border: 1px solid var(--border-hairline);
		border-radius: var(--radius-xl);
		box-shadow: var(--shadow-card);
		padding: 34px 40px 26px;
		display: flex;
		flex-direction: column;
		gap: 22px;
		animation: riseIn 200ms var(--ease-calm);
	}

	.title-input {
		width: 100%;
		border: none;
		background: transparent;
		font-family: var(--font-serif);
		font-size: 1.85rem;
		font-weight: 500;
		line-height: 1.28;
		letter-spacing: -0.018em;
		color: var(--ink-primary);
		outline: none;
		padding: 0;
	}

	.field-label {
		display: block;
		font-size: 0.73rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.055em;
		color: var(--ink-muted);
		margin-bottom: 6px;
	}

	.label-hint {
		font-weight: 400;
		text-transform: none;
		letter-spacing: 0;
		color: var(--ink-muted);
		opacity: 0.85;
	}

	.shaping-cue {
		display: flex;
		align-items: center;
		gap: 9px;
		padding: 9px 13px;
		border-radius: var(--radius-md);
		background: var(--accent-tint);
		color: var(--accent);
		font-size: 0.83rem;
		line-height: 1.45;
		animation: fadeIn 160ms var(--ease-calm);
	}

	.breadcrumb-box {
		background: var(--bg-canvas);
		border: 1px solid var(--border-hairline);
		border-radius: var(--radius-md);
		padding: 11px 15px;
	}

	.breadcrumb-input {
		width: 100%;
		border: none;
		background: transparent;
		font-size: 0.94rem;
		color: var(--ink-primary);
		outline: none;
		padding: 2px 0;
	}

	.breadcrumb-input::placeholder {
		color: var(--ink-muted);
	}

	.notes-surface {
		flex: 1;
		display: flex;
		flex-direction: column;
		padding-top: 4px;
		min-height: 320px;
	}

	.notes-label-row {
		margin-bottom: 8px;
	}

	.sheet-meta {
		padding-top: 18px;
		border-top: 1px solid var(--border-hairline);
		display: flex;
		flex-direction: column;
		gap: 11px;
	}

	.meta-group {
		display: flex;
		align-items: center;
		gap: 7px;
		flex-wrap: wrap;
	}

	.meta-toggle {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 5px 11px;
		border-radius: 999px;
		font-size: 0.79rem;
		font-weight: 500;
		color: var(--ink-secondary);
		background: var(--bg-canvas);
		border: 1px solid var(--border-hairline);
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			color 140ms ease;
	}

	.meta-toggle:hover {
		border-color: var(--border-strong);
		color: var(--ink-primary);
	}

	.meta-toggle.active-low {
		background: var(--sage-pill);
		border-color: var(--sage-ink);
		color: var(--sage-ink);
	}

	.meta-toggle.active-focus {
		background: var(--focus-pill);
		border-color: var(--focus-ink);
		color: var(--focus-ink);
	}

	.meta-toggle.active-accent {
		background: var(--accent-tint);
		border-color: var(--accent);
		color: var(--accent);
	}

	.meta-toggle.active-anchor {
		background: var(--anchor-pill);
		border-color: var(--anchor-border);
		color: var(--anchor-ink);
	}

	.meta-secondary {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}

	.context-input,
	.deadline-input,
	.workspace-select {
		padding: 6px 11px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--border-hairline);
		background: var(--bg-canvas);
		font-size: 0.82rem;
		color: var(--ink-primary);
		outline: none;
	}

	.workspace-select {
		cursor: pointer;
	}

	.context-input {
		flex: 1;
		min-width: 180px;
		max-width: 300px;
	}

	.context-input:focus,
	.deadline-input:focus,
	.workspace-select:focus {
		border-color: var(--accent);
	}

	.quiet-danger {
		margin-left: auto;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 5px 10px;
		border-radius: var(--radius-sm);
		font-size: 0.8rem;
		color: var(--ink-muted);
	}

	.quiet-danger:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	@media (max-width: 640px) {
		.focus-topbar {
			padding: 14px 14px 10px;
		}

		.focus-scroll {
			padding: 4px 14px 32px;
		}

		.focus-sheet {
			padding: 22px 20px 20px;
		}

		.title-input {
			font-size: 1.45rem;
		}

		.back-btn .kbd-hint {
			display: none;
		}
	}
</style>
