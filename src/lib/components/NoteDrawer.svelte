<script lang="ts">
	import {
		X,
		Check,
		ArrowUpRight,
		RotateCcw,
		Wind,
		Anchor,
		BatteryLow,
		Zap,
		ReceiptText,
		Trash2
	} from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';
	import InlineMarkdownEditor from './InlineMarkdownEditor.svelte';
	import type { EnergyLevel } from '../types';

	const item = $derived(ebb.activeNoteItem);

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
		class="drawer-backdrop"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) ebb.closeNotes();
		}}
	>
		<div
			id="item-note-drawer"
			class="note-drawer"
			role="dialog"
			aria-modal="true"
			aria-label="Item notes"
		>
			<div class="drawer-top">
				<div class="drawer-status-group">
					<span class="drawer-status-pill">
						{#if item.status === 'active'}
							Slot 0{item.activeSlot}
						{:else if item.status === 'pile'}
							In The Pile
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

				<div class="drawer-top-actions">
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
							<span>Active</span>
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

					<button
						type="button"
						id="close-note-drawer"
						class="icon-close"
						aria-label="Close notes"
						onclick={() => ebb.closeNotes()}
					>
						<X size={18} />
					</button>
				</div>
			</div>

			<div class="drawer-scroll">
				<input
					type="text"
					id="note-item-title"
					class="title-input"
					value={item.text}
					aria-label="Item title"
					oninput={(e) => ebb.updateItem(item.id, { text: e.currentTarget.value })}
				/>

				<div class="breadcrumb-box">
					<label for="note-breadcrumb-input" class="field-label">
						Breadcrumb <span class="label-hint">· 1-line cue shown on card &amp; status receipts</span>
					</label>
					<input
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
			</div>

			<div class="drawer-footer">
				<div class="meta-row">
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

						<button
							type="button"
							class={['meta-toggle', item.includeInReceipt && 'active-accent']}
							onclick={() =>
								ebb.updateItem(item.id, { includeInReceipt: !item.includeInReceipt })}
						>
							<ReceiptText size={13} />
							<span>In receipt</span>
						</button>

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
				</div>
			</div>
		</div>
	</div>
{/if}

<style>
	.drawer-backdrop {
		position: fixed;
		inset: 0;
		z-index: 60;
		background: var(--bg-overlay);
		display: flex;
		justify-content: flex-end;
		animation: fadeIn 160ms var(--ease-calm);
	}

	.note-drawer {
		width: min(620px, 100vw);
		height: 100vh;
		background: var(--bg-surface);
		border-left: 1px solid var(--border-hairline);
		box-shadow: var(--shadow-drawer);
		display: flex;
		flex-direction: column;
		animation: slideInRight 210ms var(--ease-calm);
	}

	.drawer-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 14px 20px;
		border-bottom: 1px solid var(--border-hairline);
	}

	.drawer-status-group {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.drawer-status-pill {
		font-family: var(--font-mono);
		font-size: 0.74rem;
		color: var(--ink-muted);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.drawer-top-actions {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.icon-close {
		width: 32px;
		height: 32px;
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

	.drawer-scroll {
		flex: 1;
		overflow-y: auto;
		padding: 22px 26px 28px;
		display: flex;
		flex-direction: column;
		gap: 18px;
	}

	.title-input {
		width: 100%;
		border: none;
		background: transparent;
		font-family: var(--font-serif);
		font-size: 1.55rem;
		font-weight: 500;
		line-height: 1.3;
		letter-spacing: -0.015em;
		color: var(--ink-primary);
		outline: none;
		padding: 0;
	}

	.field-label {
		display: block;
		font-size: 0.75rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.05em;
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

	.breadcrumb-box {
		background: var(--bg-canvas);
		border: 1px solid var(--border-hairline);
		border-radius: var(--radius-md);
		padding: 10px 13px;
	}

	.breadcrumb-input {
		width: 100%;
		border: none;
		background: transparent;
		font-size: 0.92rem;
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
		padding-top: 6px;
	}

	.notes-label-row {
		margin-bottom: 6px;
	}

	.drawer-footer {
		padding: 14px 20px 16px;
		border-top: 1px solid var(--border-hairline);
		background: var(--bg-canvas);
	}

	.meta-row {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.meta-group {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
	}

	.meta-toggle {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 5px 10px;
		border-radius: 999px;
		font-size: 0.78rem;
		font-weight: 500;
		color: var(--ink-secondary);
		background: var(--bg-surface);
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
	.deadline-input {
		padding: 5px 10px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--border-hairline);
		background: var(--bg-surface);
		font-size: 0.8rem;
		color: var(--ink-primary);
		outline: none;
	}

	.context-input {
		flex: 1;
		min-width: 150px;
	}

	.context-input:focus,
	.deadline-input:focus {
		border-color: var(--accent);
	}

	.quiet-danger {
		margin-left: auto;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 5px 9px;
		border-radius: var(--radius-sm);
		font-size: 0.78rem;
		color: var(--ink-muted);
	}

	.quiet-danger:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}
</style>
