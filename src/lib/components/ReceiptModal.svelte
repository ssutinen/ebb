<script lang="ts">
	import { X, Copy, Check, ReceiptText, AlertCircle, PenLine } from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';
	import { buildReceiptData, formatReceiptMarkdown } from '../engine/receipts';
	import InlineMarkdownEditor from './InlineMarkdownEditor.svelte';

	let copied = $state(false);
	let excludedItemIds = $state<Set<string>>(new Set());
	let extraIncludedItemIds = $state<Set<string>>(new Set());
	let excludedProjectIds = $state<Set<string>>(new Set());
	let editingBlockerProjectId = $state<string | null>(null);

	const data = $derived(
		buildReceiptData(
			ebb.workspaceItems,
			ebb.settings.receiptCadence,
			ebb.now,
			ebb.workspaceProjects
		)
	);

	function isItemSelected(id: string, defaultInclude: boolean): boolean {
		if (excludedItemIds.has(id)) return false;
		if (extraIncludedItemIds.has(id)) return true;
		return defaultInclude;
	}

	function toggleItem(id: string, currentlySelected: boolean) {
		const nextExcluded = new Set(excludedItemIds);
		const nextExtra = new Set(extraIncludedItemIds);
		if (currentlySelected) {
			nextExcluded.add(id);
			nextExtra.delete(id);
		} else {
			nextExcluded.delete(id);
			nextExtra.add(id);
		}
		excludedItemIds = nextExcluded;
		extraIncludedItemIds = nextExtra;
	}

	function toggleProject(projectId: string) {
		const next = new Set(excludedProjectIds);
		if (next.has(projectId)) next.delete(projectId);
		else next.add(projectId);
		excludedProjectIds = next;
	}

	const selectedProjectSet = $derived.by(() => {
		const set = new Set<string>();
		for (const entry of data.projectEntries) {
			if (!excludedProjectIds.has(entry.project.id)) {
				set.add(entry.project.id);
			}
		}
		return set;
	});

	const selectedItemSet = $derived.by(() => {
		const set = new Set<string>();
		for (const item of data.completed) {
			if (isItemSelected(item.id, true)) {
				set.add(item.id);
			}
		}
		for (const item of data.inProgress) {
			if (
				isItemSelected(
					item.id,
					Boolean(item.includeInReceipt || item.breadcrumb || item.status === 'active')
				)
			) {
				set.add(item.id);
			}
		}
		return set;
	});

	function formatBlockerPreview(md: string): string {
		return md
			.trim()
			.split('\n')
			.map((l) => l.replace(/^[-*#>\s]+/, '').trim())
			.filter(Boolean)
			.join(' · ');
	}

	async function copyReceipt() {
		const md = formatReceiptMarkdown(
			data,
			selectedItemSet,
			ebb.receiptScratchpad,
			selectedProjectSet
		);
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
				{#if data.projectEntries.length > 0}
					<div class="receipt-section">
						<div class="section-label">
							Projects <span class="label-sub">· active projects appear automatically</span>
						</div>

						<div class="project-receipt-list">
							{#each data.projectEntries.map((entry) => ({
								entry,
								included: selectedProjectSet.has(entry.project.id),
								blockerSummary: formatBlockerPreview(entry.project.blockers)
							})) as { entry, included, blockerSummary } (entry.project.id)}
								<div class={['project-block', !included && 'unchecked']}>
									<div class="project-block-head">
										<label class="project-check-label">
											<input
												type="checkbox"
												checked={included}
												onchange={() => toggleProject(entry.project.id)}
											/>
											<span class="project-block-title">{entry.project.name}</span>
										</label>

										<button
											type="button"
											class="blocker-edit-btn"
											onclick={() =>
												(editingBlockerProjectId =
													editingBlockerProjectId === entry.project.id ? null : entry.project.id)}
										>
											<PenLine size={12} />
											<span>{blockerSummary ? 'Edit blockers' : 'Add blocker'}</span>
										</button>
									</div>

									{#if !entry.hasProgress}
										<div class="no-progress-line">No progress</div>
									{:else}
										<div class="project-items">
											{#each entry.completed.map((item) => ({ item, checked: selectedItemSet.has(item.id) })) as { item, checked } (item.id)}
												<label class={['mini-receipt-row', !checked && 'unchecked']}>
													<input
														type="checkbox"
														{checked}
														onchange={() => toggleItem(item.id, checked)}
													/>
													<span class="mini-badge done">Done</span>
													<div class="receipt-row-text">
														<span class="row-title">{item.text}</span>
														{#if item.breadcrumb}
															<span class="row-crumb">{item.breadcrumb}</span>
														{/if}
													</div>
												</label>
											{/each}

											{#each entry.inProgress.map((item) => ({ item, checked: selectedItemSet.has(item.id) })) as { item, checked } (item.id)}
												<label class={['mini-receipt-row', !checked && 'unchecked']}>
													<input
														type="checkbox"
														{checked}
														onchange={() => toggleItem(item.id, checked)}
													/>
													<span class="mini-badge active">In progress</span>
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

									{#if editingBlockerProjectId === entry.project.id}
										<div class="inline-blocker-editor">
											<InlineMarkdownEditor
												itemKey={`receipt-blocker-${entry.project.id}`}
												value={entry.project.blockers}
												compact={true}
												placeholder="What's blocking progress on this project?"
												onchange={(md) => ebb.updateProject(entry.project.id, { blockers: md })}
											/>
										</div>
									{:else if blockerSummary}
										<div class="project-blocker-line">
											<AlertCircle size={13} />
											<span><strong>Blocked by:</strong> {blockerSummary}</span>
										</div>
									{/if}
								</div>
							{/each}
						</div>
					</div>
				{/if}

				{#if data.unattachedCompleted.length > 0 || data.projectEntries.length === 0}
					<div class="receipt-section">
						<div class="section-label">
							{data.projectEntries.length > 0 ? 'Other completed work' : 'Completed work'}
						</div>
						{#if data.unattachedCompleted.length === 0}
							<p class="empty-note">No completed items in this window yet.</p>
						{:else}
							<div class="check-list">
								{#each data.unattachedCompleted.map((item) => ({ item, checked: selectedItemSet.has(item.id) })) as { item, checked } (item.id)}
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
				{/if}

				{#if data.unattachedInProgress.length > 0}
					<div class="receipt-section">
						<div class="section-label">
							{data.projectEntries.length > 0
								? 'Other in progress & parked'
								: 'In progress & parked breadcrumbs'}
						</div>
						<div class="check-list">
							{#each data.unattachedInProgress.map((item) => ({ item, checked: selectedItemSet.has(item.id) })) as { item, checked } (item.id)}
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
					</div>
				{/if}

				<div class="receipt-section">
					<div class="section-label">
						General notes &amp; blockers <span class="label-sub">· inline Markdown scratchpad</span>
					</div>
					<div class="scratchpad-box">
						<InlineMarkdownEditor
							itemKey={`receipt-scratchpad-${ebb.activeWorkspaceId}`}
							value={ebb.receiptScratchpad}
							compact={true}
							placeholder="Optional cross-cutting blockers, upcoming focus, or shoutouts…"
							onchange={(md) => ebb.updateReceiptScratchpad(md)}
						/>
					</div>
				</div>
			</div>

			<div class="receipt-footer">
				<span class="privacy-cue">Private item &amp; project notes are excluded automatically.</span>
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
		width: min(680px, 100%);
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
		gap: 20px;
	}

	.section-label {
		font-size: 0.74rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.055em;
		color: var(--ink-muted);
		margin-bottom: 9px;
	}

	.label-sub {
		font-weight: 400;
		text-transform: none;
		letter-spacing: 0;
	}

	.project-receipt-list {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.project-block {
		padding: 12px 14px;
		border-radius: var(--radius-lg);
		background: var(--bg-canvas);
		border: 1px solid var(--border-hairline);
		display: flex;
		flex-direction: column;
		gap: 8px;
		transition: opacity 150ms ease;
	}

	.project-block.unchecked {
		opacity: 0.5;
	}

	.project-block-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}

	.project-check-label {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		cursor: pointer;
	}

	.project-check-label input[type='checkbox'] {
		accent-color: var(--accent);
	}

	.project-block-title {
		font-family: var(--font-serif);
		font-size: 1.08rem;
		font-weight: 500;
		color: var(--ink-primary);
	}

	.blocker-edit-btn {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 3px 8px;
		border-radius: var(--radius-sm);
		font-size: 0.74rem;
		color: var(--ink-muted);
	}

	.blocker-edit-btn:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.no-progress-line {
		font-size: 0.83rem;
		font-style: italic;
		color: var(--ink-muted);
		padding-left: 22px;
	}

	.project-items {
		display: flex;
		flex-direction: column;
		gap: 5px;
		padding-left: 16px;
	}

	.mini-receipt-row {
		display: flex;
		align-items: flex-start;
		gap: 8px;
		cursor: pointer;
	}

	.mini-receipt-row.unchecked {
		opacity: 0.45;
	}

	.mini-receipt-row input[type='checkbox'] {
		margin-top: 3px;
		accent-color: var(--accent);
	}

	.mini-badge {
		font-family: var(--font-mono);
		font-size: 0.67rem;
		padding: 1px 6px;
		border-radius: 999px;
		margin-top: 2px;
		flex-shrink: 0;
	}

	.mini-badge.done {
		background: var(--sage-pill);
		color: var(--sage-ink);
	}

	.mini-badge.active {
		background: var(--accent-tint);
		color: var(--accent);
	}

	.project-blocker-line {
		display: flex;
		align-items: flex-start;
		gap: 7px;
		margin-top: 2px;
		padding: 7px 10px;
		border-radius: var(--radius-sm);
		background: var(--anchor-surface);
		border: 1px solid var(--anchor-border);
		color: var(--anchor-ink);
		font-size: 0.81rem;
		line-height: 1.45;
	}

	.inline-blocker-editor {
		padding: 8px 10px;
		border-radius: var(--radius-sm);
		background: var(--anchor-surface);
		border: 1px solid var(--anchor-border);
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
		font-size: 0.88rem;
		font-weight: 500;
		color: var(--ink-primary);
	}

	.row-crumb {
		font-size: 0.79rem;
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
