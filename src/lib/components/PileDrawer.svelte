<script lang="ts">
	import {
		ArrowLeft,
		ArrowUpRight,
		Check,
		FileText,
		Wind,
		RotateCcw,
		Anchor,
		BatteryLow,
		Zap,
		Trash2,
		Shuffle,
		PenLine
	} from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';
	import { getDecayCue, getDecayProgress, getDecayStage } from '../engine/decay';
	import { isThinItem, needsShaping } from '../engine/slots';
	import { formatAnchorTimestamp } from '../engine/parser';

	const pileItems = $derived(ebb.pileItems);
	const roughCount = $derived(pileItems.filter((i) => isThinItem(i)).length);
	const futureAnchors = $derived(ebb.futureAnchors);
	const compostedItems = $derived(ebb.compostedItems);
</script>

<section id="pile-drawer" class="pile-view" aria-label="The Pile and Compost">
	<div class="pile-top">
		<div class="pile-top-left">
			<button
				type="button"
				id="close-pile-drawer"
				class="back-link"
				onclick={() => ebb.closePile()}
			>
				<ArrowLeft size={15} />
				<span>Back to Active 3</span>
			</button>

			<div class="pile-title-row">
				<h1>{ebb.pileTab === 'pile' ? 'The Pile' : 'Composted'}</h1>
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
			</div>
		</div>

		{#if ebb.pileTab === 'pile' && pileItems.length > 0}
			<div class="pile-top-actions">
				{#if roughCount > 0}
					<button
						type="button"
						id="pile-shape-trigger"
						class="pick-btn secondary"
						title="Spend 2 minutes clarifying bare quick-captures one by one"
						onclick={() => ebb.openPickOne('shape')}
					>
						<PenLine size={13} />
						<span>Shape rough ({roughCount})</span>
					</button>
				{/if}

				<button
					type="button"
					class="pick-btn"
					onclick={() => ebb.openPickOne('any')}
				>
					<Shuffle size={14} />
					<span>Pick one for me</span>
				</button>
			</div>
		{/if}
	</div>

	{#if ebb.pileTab === 'pile'}
		<p class="pile-intro">
			Soft intentions settle toward the bottom over <strong>{ebb.settings.decayDays} days</strong>
			untouched, then silently move into Compost. Click any item to open its focused workspace.
		</p>

		{#if futureAnchors.length > 0}
			<div class="pile-group">
				<div class="group-label">Later Hard Anchors</div>
				<div class="pile-list">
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
							</div>
						</div>
					{/each}
				</div>
			</div>
		{/if}

		{#if pileItems.length === 0}
			<div class="empty-pile">
				<p>The Pile is clear.</p>
				<span>Drop anything into the Capture Bar above whenever a thought surfaces.</span>
			</div>
		{:else}
			<div class="pile-list">
				{#each pileItems.map((item) => ({
					item,
					stage: getDecayStage(item, ebb.settings, ebb.now),
					remainingPct: Math.max(4, Math.round((1 - Math.min(1, getDecayProgress(item, ebb.settings, ebb.now))) * 100)),
					decayCue: getDecayCue(item, ebb.settings, ebb.now),
					shaping: needsShaping(item, ebb.settings, ebb.now)
				})) as { item, stage, remainingPct, decayCue, shaping } (item.id)}
					<div class={['pile-row', `stage-${stage}`]}>
						<button
							type="button"
							class="pile-row-main"
							onclick={() => ebb.openNotes(item.id, shaping)}
						>
							<span class="pile-title">{item.text}</span>
							{#if item.breadcrumb}
								<span class="pile-crumb">↳ {item.breadcrumb}</span>
							{/if}
							<div class="pile-meta-line">
								{#if item.projectId && ebb.getProjectName(item.projectId)}
									<span class="chip chip-neutral">{ebb.getProjectName(item.projectId)}</span>
								{/if}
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
								{#if shaping}
									<span class="chip chip-shape" title="Rough capture — click to add a quick first step or notes">
										<PenLine size={10} />
										Needs shaping
									</span>
								{/if}
								{#if decayCue}
									<span class="tide-status" title="Time remaining before silent compost">
										<span class="tide-track" aria-hidden="true">
											<span class="tide-fill" style={`width: ${remainingPct}%;`}></span>
										</span>
										<span class="decay-cue">{decayCue}</span>
									</span>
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
</section>

<style>
	.pile-view {
		width: 100%;
		max-width: 780px;
		margin: 0 auto;
		animation: fadeIn 180ms var(--ease-calm);
	}

	.pile-top {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 14px;
		margin-bottom: 12px;
		flex-wrap: wrap;
	}

	.pile-top-left {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.back-link {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 0.82rem;
		font-weight: 500;
		color: var(--ink-muted);
		padding: 2px 0;
		width: fit-content;
		transition: color 140ms var(--ease-calm);
	}

	.back-link:hover {
		color: var(--ink-primary);
	}

	.pile-title-row {
		display: flex;
		align-items: center;
		gap: 16px;
		flex-wrap: wrap;
	}

	.pile-title-row h1 {
		margin: 0;
		font-family: var(--font-serif);
		font-size: 1.65rem;
		font-weight: 500;
		letter-spacing: -0.015em;
		line-height: 1.2;
		color: var(--ink-primary);
	}

	.pile-tabs {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 3px;
		border-radius: 999px;
		background: var(--bg-recessed);
		border: 1px solid var(--border-hairline);
	}

	.tab-btn {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 11px;
		border-radius: 999px;
		font-size: 0.81rem;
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
		background: var(--bg-surface);
		color: var(--ink-primary);
		box-shadow: 0 1px 2px rgba(24, 30, 33, 0.06);
	}

	.tab-count {
		font-family: var(--font-mono);
		font-size: 0.72rem;
		color: var(--ink-muted);
	}

	.pile-top-actions {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}

	.pick-btn {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		padding: 7px 13px;
		border-radius: 999px;
		font-size: 0.83rem;
		font-weight: 500;
		background: var(--bg-surface);
		color: var(--accent);
		border: 1px solid var(--border-hairline);
		transition:
			background-color 140ms var(--ease-calm),
			border-color 140ms var(--ease-calm),
			color 140ms var(--ease-calm);
	}

	.pick-btn.secondary {
		color: var(--ink-secondary);
	}

	.pick-btn:hover {
		background: var(--accent-tint);
		border-color: var(--accent);
		color: var(--accent);
	}

	.chip-shape {
		background: var(--accent-tint);
		color: var(--accent);
	}

	.pile-intro {
		margin: 0 0 20px;
		font-size: 0.86rem;
		color: var(--ink-muted);
		line-height: 1.55;
	}

	.pile-group {
		margin-bottom: 22px;
	}

	.group-label {
		font-size: 0.73rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--anchor-ink);
		margin-bottom: 8px;
	}

	.pile-list {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	/* All rows preserve 100% readable typography; aging is communicated via surface & tide gauge */
	.pile-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 14px;
		padding: 14px 16px;
		border-radius: var(--radius-lg);
		background: var(--bg-surface);
		border: 1px solid var(--border-hairline);
		box-shadow: var(--shadow-card);
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease,
			background-color 150ms ease;
	}

	.pile-row.stage-settling {
		box-shadow: none;
	}

	.pile-row.stage-drifting {
		background: var(--bg-canvas);
		box-shadow: none;
	}

	.pile-row.stage-ebbing {
		background: var(--bg-recessed);
		border-style: dashed;
		border-color: var(--border-dashed);
		box-shadow: none;
	}

	.pile-row:hover {
		background: var(--bg-surface);
		border-style: solid;
		border-color: var(--border-strong);
		box-shadow: var(--shadow-card-hover);
	}

	.pile-row.anchor-row {
		background: var(--anchor-surface);
		border-color: var(--anchor-border);
	}

	.pile-row.composted-row {
		background: var(--bg-canvas);
		border-style: dashed;
		box-shadow: none;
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
		font-size: 0.96rem;
		font-weight: 500;
		color: var(--ink-primary);
		line-height: 1.4;
	}

	.pile-row-main:hover .pile-title {
		color: var(--accent);
	}

	.pile-crumb {
		font-size: 0.82rem;
		color: var(--ink-secondary);
	}

	.pile-meta-line {
		display: flex;
		align-items: center;
		gap: 9px;
		flex-wrap: wrap;
	}

	.meta-icon {
		color: var(--ink-muted);
		display: inline-flex;
	}

	.meta-text {
		font-size: 0.76rem;
		color: var(--ink-secondary);
	}

	.tide-status {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--bg-recessed);
		border: 1px solid var(--border-hairline);
	}

	.pile-row.stage-ebbing .tide-status {
		background: var(--bg-surface);
	}

	.tide-track {
		width: 28px;
		height: 4px;
		border-radius: 999px;
		background: var(--border-hairline);
		overflow: hidden;
		display: inline-flex;
	}

	.tide-fill {
		height: 100%;
		border-radius: 999px;
		background: var(--accent);
	}

	.pile-row.stage-ebbing .tide-fill {
		background: var(--anchor-ink);
	}

	.decay-cue {
		font-family: var(--font-mono);
		font-size: 0.71rem;
		color: var(--ink-secondary);
	}

	.pile-row-actions {
		display: flex;
		align-items: center;
		gap: 5px;
		flex-shrink: 0;
	}

	.promote-btn {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 6px 11px;
		border-radius: var(--radius-sm);
		font-size: 0.79rem;
		font-weight: 500;
		color: var(--accent);
		background: var(--accent-tint);
		transition:
			background-color 140ms ease,
			color 140ms ease;
	}

	.promote-btn:hover {
		background: var(--accent);
		color: #ffffff;
	}

	:global([data-theme='dark']) .promote-btn:hover {
		color: #10171a;
	}

	.row-icon-btn {
		width: 30px;
		height: 30px;
		border-radius: var(--radius-sm);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--ink-secondary);
	}

	.row-icon-btn:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.empty-pile {
		padding: 56px 20px;
		text-align: center;
		color: var(--ink-muted);
		background: var(--bg-recessed);
		border: 1px dashed var(--border-dashed);
		border-radius: var(--radius-xl);
	}

	.empty-pile p {
		margin: 0 0 6px;
		font-family: var(--font-serif);
		font-size: 1.2rem;
		color: var(--ink-secondary);
	}

	.empty-pile span {
		font-size: 0.85rem;
	}
</style>
