<script lang="ts">
	import { X, Copy, Check, ReceiptText } from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';
	import { buildReceiptData, formatReceiptMarkdown } from '../engine/receipts';
	import InlineMarkdownEditor from './InlineMarkdownEditor.svelte';

	let copied = $state(false);
	let excludedIds = $state<Set<string>>(new Set());
	let extraIncludedIds = $state<Set<string>>(new Set());

	const data = $derived(
		buildReceiptData(ebb.workspaceItems, ebb.settings.receiptCadence, ebb.now)
	);

	function isSelected(id: string, defaultInclude: boolean): boolean {
		if (excludedIds.has(id)) return false;
		if (extraIncludedIds.has(id)) return true;
		return defaultInclude;
	}

	function toggleItem(id: string, currentlySelected: boolean) {
		const nextExcluded = new Set(excludedIds);
		const nextExtra = new Set(extraIncludedIds);
		if (currentlySelected) {
			nextExcluded.add(id);
			nextExtra.delete(id);
		} else {
			nextExcluded.delete(id);
			nextExtra.add(id);
		}
		excludedIds = nextExcluded;
		extraIncludedIds = nextExtra;
	}

	const selectedSet = $derived.by(() => {
		const set = new Set<string>();
		for (const item of data.completed) {
			if (isSelected(item.id, item.includeInReceipt || true)) {
				set.add(item.id);
			}
		}
		for (const item of data.inProgress) {
			if (isSelected(item.id, Boolean(item.includeInReceipt || item.breadcrumb))) {
				set.add(item.id);
			}
		}
		return set;
	});

	async function copyReceipt() {
		const md = formatReceiptMarkdown(data, selectedSet, ebb.receiptScratchpad);
		try {
			await navigator.clipboard.writeText(md);
			copied = true;
			ebb.showToast('Receipt copied as Markdown');
			setTimeout(() => {
				copied = false;
			}, 2000);
		} catch {
			ebb.showToast('Clipboard unavailable');
		}
	}
</script>

{#if ebb.receiptOpen}
	<div
		class="modal-backdrop"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) ebb.receiptOpen = false;
		}}
	>
		<div
			id="receipt-modal"
			class="receipt-modal"
			role="dialog"
			aria-modal="true"
			aria-label="Status receipt"
		>
			<div class="receipt-head">
				<div class="head-left">
					<div class="head-title">
						<ReceiptText size={17} />
						<h2>Status Receipt</h2>
					</div>
					<span class="head-window"
						>{ebb.activeWorkspace.name} · {data.windowLabel} · {ebb.settings.receiptCadence}</span
					>
				</div>

				<div class="head-actions">
					<div class="cadence-toggle" role="group" aria-label="Receipt cadence">
						<button
							type="button"
							class={['cadence-btn', ebb.settings.receiptCadence === 'weekly' && 'active']}
							onclick={() => ebb.setReceiptCadence('weekly')}
						>
							Weekly
						</button>
						<button
							type="button"
							class={['cadence-btn', ebb.settings.receiptCadence === 'biweekly' && 'active']}
							onclick={() => ebb.setReceiptCadence('biweekly')}
						>
							Biweekly
						</button>
					</div>

					<button
						type="button"
						class="icon-close"
						aria-label="Close receipt"
						onclick={() => (ebb.receiptOpen = false)}
					>
						<X size={18} />
					</button>
				</div>
			</div>

			<div class="receipt-body">
				<div class="receipt-section">
					<div class="section-label">Completed work</div>
					{#if data.completed.length === 0}
						<p class="empty-note">No completed items in this window yet.</p>
					{:else}
						<div class="check-list">
							{#each data.completed.map((item) => ({ item, checked: selectedSet.has(item.id) })) as { item, checked } (item.id)}
								<label class={['receipt-row', !checked && 'unchecked']}>
									<input
										type="checkbox"
										{checked}
										onchange={() => toggleItem(item.id, checked)}
									/>
									<div class="receipt-row-text">
										<span class="row-title">{item.text}</span>
										{#if item.breadcrumb}
											<span class="row-crumb">{item.breadcrumb}</span>
										{/if}
									</div>
								</label>
							{/each}
						</div>
					{/if}
				</div>

				<div class="receipt-section">
					<div class="section-label">In progress &amp; parked breadcrumbs</div>
					{#if data.inProgress.length === 0}
						<p class="empty-note">
							Items tagged <code>@work</code> or carrying a 1-line breadcrumb appear here automatically.
						</p>
					{:else}
						<div class="check-list">
							{#each data.inProgress.map((item) => ({ item, checked: selectedSet.has(item.id) })) as { item, checked } (item.id)}
								<label class={['receipt-row', !checked && 'unchecked']}>
									<input
										type="checkbox"
										{checked}
										onchange={() => toggleItem(item.id, checked)}
									/>
									<div class="receipt-row-text">
										<span class="row-title">{item.text}</span>
										{#if item.breadcrumb}
											<span class="row-crumb">↳ {item.breadcrumb}</span>
										{/if}
									</div>
								</label>
							{/each}
						</div>
					{/if}
				</div>

				<div class="receipt-section">
					<div class="section-label">
						Blockers &amp; context <span class="label-sub">· inline Markdown scratchpad</span>
					</div>
					<div class="scratchpad-box">
						<InlineMarkdownEditor
							itemKey={`receipt-scratchpad-${ebb.activeWorkspaceId}`}
							value={ebb.receiptScratchpad}
							compact={true}
							placeholder="Optional blockers, upcoming focus, or shoutouts…"
							onchange={(md) => ebb.updateReceiptScratchpad(md)}
						/>
					</div>
				</div>
			</div>

			<div class="receipt-footer">
				<span class="privacy-cue">Private item notes are excluded automatically.</span>
				<button type="button" id="copy-receipt-btn" class="btn-primary" onclick={copyReceipt}>
					{#if copied}
						<Check size={15} />
						<span>Copied Markdown</span>
					{:else}
						<Copy size={15} />
						<span>Copy for status update</span>
					{/if}
				</button>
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

	.receipt-modal {
		width: min(640px, 100%);
		max-height: 88vh;
		background: var(--bg-surface);
		border: 1px solid var(--border-hairline);
		border-radius: var(--radius-xl);
		box-shadow: var(--shadow-modal);
		display: flex;
		flex-direction: column;
		overflow: hidden;
		animation: riseIn 180ms var(--ease-calm);
	}

	.receipt-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 16px 22px;
		border-bottom: 1px solid var(--border-hairline);
		flex-wrap: wrap;
	}

	.head-title {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--ink-primary);
	}

	.head-title h2 {
		margin: 0;
		font-family: var(--font-serif);
		font-size: 1.32rem;
		font-weight: 500;
	}

	.head-window {
		display: block;
		margin-top: 2px;
		font-size: 0.78rem;
		color: var(--ink-muted);
		text-transform: capitalize;
	}

	.head-actions {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.cadence-toggle {
		display: inline-flex;
		padding: 2px;
		border-radius: 999px;
		background: var(--bg-recessed);
		border: 1px solid var(--border-hairline);
	}

	.cadence-btn {
		padding: 4px 10px;
		border-radius: 999px;
		font-size: 0.76rem;
		font-weight: 500;
		color: var(--ink-secondary);
	}

	.cadence-btn.active {
		background: var(--bg-surface);
		color: var(--ink-primary);
		box-shadow: 0 1px 2px rgba(24, 30, 33, 0.08);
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

	.receipt-body {
		flex: 1;
		overflow-y: auto;
		padding: 18px 22px;
		display: flex;
		flex-direction: column;
		gap: 18px;
	}

	.section-label {
		font-size: 0.74rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.055em;
		color: var(--ink-muted);
		margin-bottom: 8px;
	}

	.label-sub {
		font-weight: 400;
		text-transform: none;
		letter-spacing: 0;
	}

	.check-list {
		display: flex;
		flex-direction: column;
		gap: 5px;
	}

	.receipt-row {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		padding: 8px 10px;
		border-radius: var(--radius-md);
		background: var(--bg-canvas);
		border: 1px solid var(--border-hairline);
		cursor: pointer;
		transition: opacity 150ms ease;
	}

	.receipt-row.unchecked {
		opacity: 0.5;
	}

	.receipt-row input[type='checkbox'] {
		margin-top: 3px;
		accent-color: var(--accent);
	}

	.receipt-row-text {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}

	.row-title {
		font-size: 0.9rem;
		font-weight: 500;
		color: var(--ink-primary);
	}

	.row-crumb {
		font-size: 0.8rem;
		color: var(--ink-secondary);
	}

	.empty-note {
		margin: 0;
		font-size: 0.84rem;
		color: var(--ink-muted);
		padding: 10px 12px;
		border-radius: var(--radius-md);
		background: var(--bg-canvas);
	}

	.empty-note code {
		font-family: var(--font-mono);
		font-size: 0.78rem;
		padding: 1px 4px;
		border-radius: 4px;
		background: var(--bg-recessed);
	}

	.scratchpad-box {
		padding: 12px 14px;
		border-radius: var(--radius-md);
		background: var(--bg-canvas);
		border: 1px solid var(--border-hairline);
	}

	.receipt-footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 14px 22px;
		border-top: 1px solid var(--border-hairline);
		background: var(--bg-canvas);
		flex-wrap: wrap;
	}

	.privacy-cue {
		font-size: 0.78rem;
		color: var(--ink-muted);
	}
</style>
