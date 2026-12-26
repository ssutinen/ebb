<script lang="ts">
	import {
		Check,
		Bookmark,
		FileText,
		Wind,
		Anchor,
		Shuffle,
		Layers,
		BatteryLow,
		Zap
	} from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';
	import { formatAnchorTimestamp } from '../engine/parser';
	import type { ActiveSlotNumber, Item } from '../types';

	const SLOT_NUMBERS: ActiveSlotNumber[] = [1, 2, 3];

	let parkingItemId = $state<string | null>(null);
	let parkDraft = $state('');

	function startParking(item: Item) {
		parkingItemId = item.id;
		parkDraft = item.breadcrumb ?? '';
	}

	function commitPark(itemId: string, stepBackToPile: boolean) {
		ebb.parkItem(itemId, parkDraft, stepBackToPile);
		parkingItemId = null;
		parkDraft = '';
	}

	function cancelPark() {
		parkingItemId = null;
		parkDraft = '';
	}
</script>

<section class="active-section" aria-label="Active 3 focus slots">
	<div class="section-header">
		<div class="section-heading">
			<h1>Active 3</h1>
			<span class="section-caption">Fixed focus slots · nothing shifts when one clears</span>
		</div>

		<button
			type="button"
			id="pick-one-trigger"
			class="pick-one-btn"
			onclick={() => ebb.openPickOne('any')}
		>
			<Shuffle size={14} />
			<span>Pick one for me</span>
		</button>
	</div>

	<div class="slots-grid">
		{#each SLOT_NUMBERS.map((slotNum, index) => ({ slotNum, item: ebb.activeSlots[index] })) as { slotNum, item } (slotNum)}
			{#if item}
				<article
					id={`active-slot-${slotNum}`}
					class={['slot-card filled', item.kind === 'anchor' && 'is-anchor']}
					aria-label={`Slot ${slotNum}: ${item.text}`}
				>
					<div class="slot-top">
						<span class="slot-badge">0{slotNum}</span>

						<div class="slot-indicators">
							{#if item.kind === 'anchor' && item.deadlineAt}
								<span class="chip chip-anchor">
									<Anchor size={11} />
									{formatAnchorTimestamp(item.deadlineAt, ebb.now)}
								</span>
							{/if}

							{#if item.energy === 'low'}
								<span class="chip chip-low" title="Low Battery">
									<BatteryLow size={12} />
									Low
								</span>
							{:else if item.energy === 'focus'}
								<span class="chip chip-focus" title="Focus">
									<Zap size={11} />
									Focus
								</span>
							{/if}

							{#if item.notes && item.notes.trim().length > 0}
								<button
									type="button"
									class="note-dot-btn"
									title="Open notes (Space)"
									aria-label="Item has notes — open notes"
									onclick={() => ebb.openNotes(item.id)}
								>
									<FileText size={13} />
								</button>
							{/if}
						</div>
					</div>

					<button
						type="button"
						class="slot-body-trigger"
						onclick={() => ebb.openNotes(item.id)}
					>
						<h2 class="slot-title">{item.text}</h2>

						{#if item.breadcrumb}
							<p class="slot-breadcrumb">
								<span class="crumb-marker" aria-hidden="true">↳</span>
								<span>{item.breadcrumb}</span>
							</p>
						{/if}

						{#if item.projectId || item.contextCue}
							<div class="slot-submeta">
								{#if item.projectId && ebb.getProjectName(item.projectId)}
									<span class="slot-project">{ebb.getProjectName(item.projectId)}</span>
								{/if}
								{#if item.contextCue}
									<span class="slot-context">{item.contextCue}</span>
								{/if}
							</div>
						{/if}
					</button>

					{#if parkingItemId === item.id}
						<div class="park-editor">
							<input
								type="text"
								class="park-input"
								bind:value={parkDraft}
								placeholder="Where did you leave off? (1 line)"
								onkeydown={(e) => {
									if (e.key === 'Enter') {
										e.preventDefault();
										commitPark(item.id, false);
									} else if (e.key === 'Escape') {
										cancelPark();
									}
								}}
							/>
							<div class="park-actions">
								<button
									type="button"
									class="park-btn primary"
									onclick={() => commitPark(item.id, false)}
								>
									Keep here
								</button>
								<button
									type="button"
									class="park-btn"
									onclick={() => commitPark(item.id, true)}
								>
									Step to Pile
								</button>
								<button type="button" class="park-btn ghost" onclick={cancelPark}>Cancel</button>
							</div>
						</div>
					{:else}
						<div class="slot-actions">
							<button
								type="button"
								class="action-btn done"
								title="Mark finished"
								onclick={() => ebb.markDone(item.id)}
							>
								<Check size={14} />
								<span>Done</span>
							</button>

							<button
								type="button"
								class="action-btn"
								title="Leave a 1-line breadcrumb or step back to Pile"
								onclick={() => startParking(item)}
							>
								<Bookmark size={13} />
								<span>Park</span>
							</button>

							<button
								type="button"
								class="action-btn"
								title="Open inline Markdown notes (Space)"
								onclick={() => ebb.openNotes(item.id)}
							>
								<FileText size={13} />
								<span>Notes</span>
							</button>

							<button
								type="button"
								class="action-btn drop"
								title="Quietly compost"
								aria-label="Drop item to compost"
								onclick={() => ebb.dropItem(item.id)}
							>
								<Wind size={13} />
								<span>Drop</span>
							</button>
						</div>
					{/if}
				</article>
			{:else}
				<div
					id={`active-slot-${slotNum}`}
					class="slot-card empty"
					aria-label={`Slot ${slotNum}: Open`}
				>
					<div class="slot-top">
						<span class="slot-badge open">0{slotNum}</span>
						<span class="open-label">Open slot</span>
					</div>

					<div class="empty-center">
						<p class="empty-copy">Space to breathe, or pull one item in.</p>
						<div class="empty-actions">
							<button
								type="button"
								class="empty-btn"
								onclick={() => ebb.openPile('pile')}
							>
								<Layers size={13} />
								<span>From Pile</span>
							</button>
							<button
								type="button"
								class="empty-btn"
								onclick={() => (ebb.pickOneOpen = true)}
							>
								<Shuffle size={13} />
								<span>Hand me one</span>
							</button>
						</div>
					</div>
				</div>
			{/if}
		{/each}
	</div>
</section>

<style>
	.active-section {
		width: 100%;
	}

	.section-header {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 14px;
		flex-wrap: wrap;
	}

	.section-heading {
		display: flex;
		align-items: baseline;
		gap: 12px;
		flex-wrap: wrap;
	}

	.section-heading h1 {
		margin: 0;
		font-family: var(--font-serif);
		font-size: 1.55rem;
		font-weight: 500;
		letter-spacing: -0.015em;
		line-height: 1.2;
		color: var(--ink-primary);
	}

	.section-caption {
		font-size: 0.82rem;
		color: var(--ink-muted);
	}

	.pick-one-btn {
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
		box-shadow: 0 1px 2px rgba(29, 36, 40, 0.03);
		transition:
			background-color 150ms var(--ease-calm),
			border-color 150ms var(--ease-calm),
			transform 120ms var(--ease-calm);
	}

	.pick-one-btn:hover {
		background: var(--accent-tint);
		border-color: var(--accent);
	}

	.pick-one-btn:active {
		transform: translateY(1px);
	}

	.slots-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 16px;
	}

	.slot-card {
		min-height: 238px;
		border-radius: var(--radius-xl);
		padding: 18px 18px 14px;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		transition:
			transform 180ms var(--ease-calm),
			box-shadow 180ms var(--ease-calm),
			border-color 180ms var(--ease-calm),
			background-color 180ms var(--ease-calm);
	}

	.slot-card.filled {
		background: var(--bg-surface);
		border: 1px solid var(--border-hairline);
		box-shadow: var(--shadow-card);
	}

	.slot-card.filled:hover {
		border-color: var(--border-strong);
		box-shadow: var(--shadow-card-hover);
		transform: translateY(-1px);
	}

	.slot-card.filled.is-anchor {
		background: var(--anchor-surface);
		border-color: var(--anchor-border);
	}

	.slot-card.empty {
		background: var(--bg-recessed);
		border: 1px dashed var(--border-dashed);
		box-shadow: inset 0 1px 3px rgba(29, 36, 40, 0.03);
	}

	.slot-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 12px;
	}

	.slot-badge {
		font-family: var(--font-mono);
		font-size: 0.74rem;
		font-weight: 500;
		color: var(--ink-muted);
		letter-spacing: 0.04em;
	}

	.slot-badge.open {
		opacity: 0.7;
	}

	.open-label {
		font-size: 0.75rem;
		color: var(--ink-muted);
	}

	.slot-indicators {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
		justify-content: flex-end;
	}

	.note-dot-btn {
		width: 24px;
		height: 24px;
		border-radius: 6px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--accent);
		background: var(--accent-tint);
		transition: background-color 140ms var(--ease-calm);
	}

	.note-dot-btn:hover {
		background: var(--accent);
		color: #ffffff;
	}

	:global([data-theme='dark']) .note-dot-btn:hover {
		color: #10171a;
	}

	.slot-body-trigger {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		text-align: left;
		padding: 0;
		width: 100%;
		gap: 10px;
	}

	.slot-title {
		margin: 0;
		font-size: 1.03rem;
		font-weight: 500;
		line-height: 1.42;
		color: var(--ink-primary);
		letter-spacing: -0.008em;
		transition: color 140ms ease;
	}

	.slot-body-trigger:hover .slot-title {
		color: var(--accent);
	}

	.slot-breadcrumb {
		margin: 0;
		display: flex;
		align-items: flex-start;
		gap: 6px;
		font-size: 0.83rem;
		line-height: 1.45;
		color: var(--ink-secondary);
		padding: 6px 9px;
		border-radius: var(--radius-sm);
		background: var(--bg-canvas);
		width: 100%;
	}

	.crumb-marker {
		color: var(--ink-muted);
		flex-shrink: 0;
	}

	.slot-submeta {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}

	.slot-project {
		font-size: 0.72rem;
		font-weight: 500;
		color: var(--ink-secondary);
		background: var(--bg-recessed);
		padding: 2px 7px;
		border-radius: 999px;
	}

	.slot-context {
		font-size: 0.75rem;
		color: var(--ink-muted);
	}

	.slot-actions {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 4px;
		margin-top: 16px;
		padding-top: 11px;
		border-top: 1px solid var(--border-hairline);
	}

	.action-btn {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 5px 8px;
		border-radius: var(--radius-sm);
		font-size: 0.78rem;
		font-weight: 500;
		color: var(--ink-secondary);
		transition:
			background-color 140ms var(--ease-calm),
			color 140ms var(--ease-calm);
	}

	.action-btn:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.action-btn.done {
		color: var(--accent);
	}

	.action-btn.done:hover {
		background: var(--accent-tint);
		color: var(--accent-hover);
	}

	.action-btn.drop {
		color: var(--ink-muted);
	}

	.park-editor {
		margin-top: 14px;
		padding-top: 10px;
		border-top: 1px solid var(--border-hairline);
		display: flex;
		flex-direction: column;
		gap: 8px;
		animation: fadeIn 140ms var(--ease-calm);
	}

	.park-input {
		width: 100%;
		padding: 7px 10px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--border-strong);
		background: var(--bg-canvas);
		font-size: 0.83rem;
		color: var(--ink-primary);
		outline: none;
	}

	.park-input:focus {
		border-color: var(--accent);
	}

	.park-actions {
		display: flex;
		align-items: center;
		gap: 5px;
		flex-wrap: wrap;
	}

	.park-btn {
		padding: 4px 9px;
		border-radius: var(--radius-sm);
		font-size: 0.76rem;
		font-weight: 500;
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.park-btn.primary {
		background: var(--accent);
		color: #ffffff;
	}

	:global([data-theme='dark']) .park-btn.primary {
		color: #10171a;
	}

	.park-btn.ghost {
		background: transparent;
		color: var(--ink-muted);
	}

	.empty-center {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		text-align: center;
		gap: 12px;
		padding: 12px 6px;
	}

	.empty-copy {
		margin: 0;
		font-family: var(--font-serif);
		font-style: italic;
		font-size: 0.94rem;
		color: var(--ink-muted);
	}

	.empty-actions {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
		justify-content: center;
	}

	.empty-btn {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 5px 10px;
		border-radius: var(--radius-sm);
		font-size: 0.78rem;
		font-weight: 500;
		color: var(--ink-secondary);
		background: var(--bg-surface);
		border: 1px solid var(--border-hairline);
		transition:
			border-color 140ms var(--ease-calm),
			color 140ms var(--ease-calm);
	}

	.empty-btn:hover {
		border-color: var(--accent);
		color: var(--accent);
	}

	@media (max-width: 880px) {
		.slots-grid {
			grid-template-columns: 1fr;
			gap: 12px;
		}

		.slot-card {
			min-height: 150px;
		}
	}
</style>
