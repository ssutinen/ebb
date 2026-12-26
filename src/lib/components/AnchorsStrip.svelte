<script lang="ts">
	import { Anchor, Check, FileText, ArrowUpRight } from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';
	import { formatAnchorTimestamp } from '../engine/parser';

	const anchors = $derived(ebb.upcomingAnchors);
</script>

{#if anchors.length > 0}
	<section class="anchors-strip" aria-label="Today's hard anchors">
		<div class="anchors-head">
			<span class="anchors-title">
				<Anchor size={13} />
				<span>Hard Anchors</span>
			</span>
			<span class="anchors-sub">Real external commitments · next 48h</span>
		</div>

		<div class="anchors-list">
			{#each anchors as item (item.id)}
				<div class="anchor-row">
					<button
						type="button"
						class="anchor-check"
						title="Mark anchor complete"
						aria-label={`Complete ${item.text}`}
						onclick={() => ebb.markDone(item.id)}
					>
						<Check size={13} />
					</button>

					<button
						type="button"
						class="anchor-main"
						onclick={() => ebb.openNotes(item.id)}
						onkeydown={(e) => {
							if (e.key === ' ') {
								e.preventDefault();
								ebb.openNotes(item.id);
							}
						}}
					>
						<span class="anchor-text">{item.text}</span>
						{#if item.breadcrumb}
							<span class="anchor-crumb">— {item.breadcrumb}</span>
						{/if}
						{#if item.notes && item.notes.trim().length > 0}
							<span class="note-indicator" title="Has notes">
								<FileText size={12} />
							</span>
						{/if}
					</button>

					<div class="anchor-meta">
						{#if item.deadlineAt}
							<span class="chip chip-anchor">{formatAnchorTimestamp(item.deadlineAt, ebb.now)}</span>
						{/if}
						{#if item.status !== 'active'}
							<button
								type="button"
								class="anchor-pull"
								title="Pull into Active 3"
								onclick={() => ebb.requestPromoteToActive(item.id)}
							>
								<ArrowUpRight size={13} />
							</button>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	</section>
{/if}

<style>
	.anchors-strip {
		width: 100%;
		background: var(--anchor-surface);
		border: 1px solid var(--anchor-border);
		border-radius: var(--radius-lg);
		padding: 10px 14px;
		animation: fadeIn 180ms var(--ease-calm);
	}

	.anchors-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 6px;
	}

	.anchors-title {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 0.74rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--anchor-ink);
	}

	.anchors-sub {
		font-size: 0.75rem;
		color: var(--ink-muted);
	}

	.anchors-list {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.anchor-row {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 6px 4px;
		border-radius: var(--radius-sm);
		transition: background-color 140ms var(--ease-calm);
	}

	.anchor-row:hover {
		background: rgba(143, 78, 39, 0.05);
	}

	.anchor-check {
		width: 21px;
		height: 21px;
		border-radius: 50%;
		border: 1.5px solid var(--anchor-border);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: transparent;
		flex-shrink: 0;
		transition:
			background-color 140ms var(--ease-calm),
			border-color 140ms var(--ease-calm),
			color 140ms var(--ease-calm);
	}

	.anchor-check:hover {
		border-color: var(--anchor-ink);
		background: var(--anchor-pill);
		color: var(--anchor-ink);
	}

	.anchor-main {
		display: flex;
		align-items: baseline;
		gap: 7px;
		flex: 1;
		min-width: 0;
		text-align: left;
		padding: 0;
	}

	.anchor-text {
		font-size: 0.93rem;
		font-weight: 500;
		color: var(--ink-primary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.anchor-crumb {
		font-size: 0.82rem;
		color: var(--ink-secondary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.note-indicator {
		color: var(--ink-muted);
		display: inline-flex;
		align-items: center;
		flex-shrink: 0;
	}

	.anchor-meta {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-shrink: 0;
	}

	.anchor-pull {
		width: 24px;
		height: 24px;
		border-radius: var(--radius-sm);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--ink-muted);
	}

	.anchor-pull:hover {
		background: var(--anchor-pill);
		color: var(--anchor-ink);
	}

	@media (max-width: 640px) {
		.anchors-sub,
		.anchor-crumb {
			display: none;
		}
	}
</style>
