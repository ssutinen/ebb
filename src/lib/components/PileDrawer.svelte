<script lang="ts">
	import {
		X,
		ArrowUpRight,
		Check,
		FileText,
		Wind,
		RotateCcw,
		Anchor,
		BatteryLow,
		Zap,
		Trash2
	} from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';
	import { getDecayCue, getDecayOpacity } from '../engine/decay';
	import { formatAnchorTimestamp } from '../engine/parser';

	const pileItems = $derived(ebb.pileItems);
	const futureAnchors = $derived(ebb.futureAnchors);
	const compostedItems = $derived(ebb.compostedItems);
</script>

{#if ebb.pileOpen}
	<div
		class="drawer-backdrop"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) ebb.closePile();
		}}
	>
		<div
			id="pile-drawer"
			class="pile-drawer"
			role="dialog"
			aria-modal="true"
			aria-label="The Pile and Compost"
		>
			<div class="pile-header">
				<div class="pile-tabs" role="tablist">
					<button
						type="button"
						id="tab-pile"
						role="tab"
						aria-selected={ebb.pileTab === 'pile'}
						class={['tab-btn', ebb.pileTab === 'pile' && 'active']}
						onclick={() => (ebb.pileTab = 'pile')}
					>
						<span>The Pile</span>
						<span class="tab-count">{pileItems.length}</span>
					</button>

					<button
						type="button"
						id="tab-composted"
						role="tab"
						aria-selected={ebb.pileTab === 'composted'}
						class={['tab-btn', ebb.pileTab === 'composted' && 'active']}
						onclick={() => (ebb.pileTab = 'composted')}
					>
						<span>Composted</span>
						<span class="tab-count">{compostedItems.length}</span>
					</button>
				</div>

				<button
					type="button"
					id="close-pile-drawer"
					class="icon-close"
					aria-label="Close Pile"
					onclick={() => ebb.closePile()}
				>
					<X size={18} />
				</button>
			</div>

			<div class="pile-scroll">
				{#if ebb.pileTab === 'pile'}
					<p class="pile-intro">
						Soft intentions fade gently over <strong>{ebb.settings.decayDays} days</strong> untouched,
						then silently drift into Compost.
					</p>

					{#if futureAnchors.length > 0}
						<div class="pile-group">
							<div class="group-label">Later Hard Anchors</div>
							{#each futureAnchors as item (item.id)}
								<div class="pile-row anchor-row">
									<button
										type="button"
										class="pile-row-main"
										onclick={() => ebb.openNotes(item.id)}
									>
										<span class="pile-title">{item.text}</span>
										<div class="pile-meta-line">
											{#if item.deadlineAt}
												<span class="chip chip-anchor">
													<Anchor size={10} />
													{formatAnchorTimestamp(item.deadlineAt, ebb.now)}
												</span>
											{/if}
											{#if item.notes && item.notes.trim().length > 0}
												<span class="meta-icon" title="Has notes"><FileText size={12} /></span>
											{/if}
										</div>
									</button>

									<div class="pile-row-actions">
										<button
											type="button"
											class="row-icon-btn"
											title="Pull into Active 3"
											onclick={() => ebb.requestPromoteToActive(item.id)}
										>
											<ArrowUpRight size={14} />
										</button>
										<button
											type="button"
											class="row-icon-btn"
											title="Mark done"
											onclick={() => ebb.markDone(item.id)}
										>
											<Check size={14} />
										</button>
									</div>
								</div>
							{/each}
						</div>
					{/if}

					{#if pileItems.length === 0}
						<div class="empty-pile">
							<p>The Pile is clear.</p>
							<span>Drop anything into the Capture Bar whenever a thought surfaces.</span>
						</div>
					{:else}
						<div class="pile-list">
							{#each pileItems.map((item) => ({ item, opacity: getDecayOpacity(item, ebb.settings, ebb.now), decayCue: getDecayCue(item, ebb.settings, ebb.now) })) as { item, opacity, decayCue } (item.id)}
								<div class="pile-row" style={`opacity: ${opacity};`}>
									<button
										type="button"
										class="pile-row-main"
										onclick={() => ebb.openNotes(item.id)}
									>
										<span class="pile-title">{item.text}</span>
										{#if item.breadcrumb}
											<span class="pile-crumb">↳ {item.breadcrumb}</span>
										{/if}
										<div class="pile-meta-line">
											{#if item.energy === 'low'}
												<span class="chip chip-low">
													<BatteryLow size={11} />
													Low
												</span>
											{:else if item.energy === 'focus'}
												<span class="chip chip-focus">
													<Zap size={10} />
													Focus
												</span>
											{/if}
											{#if item.contextCue}
												<span class="meta-text">{item.contextCue}</span>
											{/if}
											{#if item.notes && item.notes.trim().length > 0}
												<span class="meta-icon" title="Has notes"><FileText size={12} /></span>
											{/if}
											{#if decayCue}
												<span class="decay-cue">{decayCue}</span>
											{/if}
										</div>
									</button>

									<div class="pile-row-actions">
										<button
											type="button"
											class="promote-btn"
											title="Pull into Active 3"
											onclick={() => ebb.requestPromoteToActive(item.id)}
										>
											<ArrowUpRight size={13} />
											<span>Active</span>
										</button>
										<button
											type="button"
											class="row-icon-btn"
											title="Mark done"
											onclick={() => ebb.markDone(item.id)}
										>
											<Check size={14} />
										</button>
										<button
											type="button"
											class="row-icon-btn"
											title="Quietly compost"
											onclick={() => ebb.dropItem(item.id)}
										>
											<Wind size={14} />
										</button>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				{:else}
					<p class="pile-intro">
						Nothing is truly lost. Composted items and their notes stay searchable and can be rescued
						in one click.
					</p>

					{#if compostedItems.length === 0}
						<div class="empty-pile">
							<p>Compost is empty.</p>
							<span>Items you drop or leave untouched past their shelf life gather quietly here.</span>
						</div>
					{:else}
						<div class="pile-list">
							{#each compostedItems as item (item.id)}
								<div class="pile-row composted-row">
									<button
										type="button"
										class="pile-row-main"
										onclick={() => ebb.openNotes(item.id)}
									>
										<span class="pile-title">{item.text}</span>
										{#if item.notes && item.notes.trim().length > 0}
											<div class="pile-meta-line">
												<span class="meta-icon"><FileText size={12} /></span>
												<span class="meta-text">Notes preserved</span>
											</div>
										{/if}
									</button>

									<div class="pile-row-actions">
										<button
											type="button"
											class="promote-btn"
											onclick={() => ebb.rescueItem(item.id, false)}
										>
											<RotateCcw size={13} />
											<span>Rescue</span>
										</button>
										<button
											type="button"
											class="row-icon-btn"
											title="Rescue directly to Active 3"
											onclick={() => ebb.rescueItem(item.id, true)}
										>
											<ArrowUpRight size={14} />
										</button>
										<button
											type="button"
											class="row-icon-btn"
											title="Delete permanently"
											onclick={() => ebb.deleteItemPermanently(item.id)}
										>
											<Trash2 size={13} />
										</button>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				{/if}
			</div>
		</div>
	</div>
{/if}

<style>
	.drawer-backdrop {
		position: fixed;
		inset: 0;
		z-index: 50;
		background: var(--bg-overlay);
		display: flex;
		justify-content: flex-end;
		animation: fadeIn 150ms var(--ease-calm);
	}

	.pile-drawer {
		width: min(500px, 100vw);
		height: 100vh;
		background: var(--bg-surface);
		border-left: 1px solid var(--border-hairline);
		box-shadow: var(--shadow-drawer);
		display: flex;
		flex-direction: column;
		animation: slideInRight 200ms var(--ease-calm);
	}

	.pile-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 14px 18px;
		border-bottom: 1px solid var(--border-hairline);
	}

	.pile-tabs {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.tab-btn {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		padding: 6px 12px;
		border-radius: 999px;
		font-size: 0.85rem;
		font-weight: 500;
		color: var(--ink-muted);
		transition:
			background-color 140ms ease,
			color 140ms ease;
	}

	.tab-btn:hover {
		color: var(--ink-primary);
	}

	.tab-btn.active {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.tab-count {
		font-family: var(--font-mono);
		font-size: 0.74rem;
		color: var(--ink-muted);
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

	.pile-scroll {
		flex: 1;
		overflow-y: auto;
		padding: 16px 20px 28px;
	}

	.pile-intro {
		margin: 0 0 16px;
		font-size: 0.83rem;
		color: var(--ink-muted);
		line-height: 1.5;
	}

	.pile-group {
		margin-bottom: 18px;
	}

	.group-label {
		font-size: 0.72rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--anchor-ink);
		margin-bottom: 8px;
	}

	.pile-list {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.pile-row {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px;
		padding: 11px 12px;
		border-radius: var(--radius-md);
		background: var(--bg-canvas);
		border: 1px solid var(--border-hairline);
		transition:
			opacity 220ms var(--ease-calm),
			border-color 150ms ease,
			background-color 150ms ease;
	}

	.pile-row:hover {
		opacity: 1 !important;
		border-color: var(--border-strong);
	}

	.pile-row.anchor-row {
		background: var(--anchor-surface);
		border-color: var(--anchor-border);
	}

	.pile-row.composted-row {
		opacity: 0.82;
	}

	.pile-row-main {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 5px;
		text-align: left;
		padding: 0;
	}

	.pile-title {
		font-size: 0.91rem;
		font-weight: 500;
		color: var(--ink-primary);
		line-height: 1.4;
	}

	.pile-crumb {
		font-size: 0.8rem;
		color: var(--ink-secondary);
	}

	.pile-meta-line {
		display: flex;
		align-items: center;
		gap: 7px;
		flex-wrap: wrap;
	}

	.meta-icon {
		color: var(--ink-muted);
		display: inline-flex;
	}

	.meta-text {
		font-size: 0.74rem;
		color: var(--ink-muted);
	}

	.decay-cue {
		font-family: var(--font-mono);
		font-size: 0.71rem;
		color: var(--ink-muted);
	}

	.pile-row-actions {
		display: flex;
		align-items: center;
		gap: 4px;
		flex-shrink: 0;
	}

	.promote-btn {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 5px 9px;
		border-radius: var(--radius-sm);
		font-size: 0.77rem;
		font-weight: 500;
		color: var(--accent);
		background: var(--accent-tint);
	}

	.promote-btn:hover {
		background: var(--accent);
		color: #ffffff;
	}

	:global([data-theme='dark']) .promote-btn:hover {
		color: #10171a;
	}

	.row-icon-btn {
		width: 28px;
		height: 28px;
		border-radius: var(--radius-sm);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--ink-muted);
	}

	.row-icon-btn:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.empty-pile {
		padding: 40px 16px;
		text-align: center;
		color: var(--ink-muted);
	}

	.empty-pile p {
		margin: 0 0 6px;
		font-family: var(--font-serif);
		font-size: 1.15rem;
		color: var(--ink-secondary);
	}

	.empty-pile span {
		font-size: 0.84rem;
	}
</style>
