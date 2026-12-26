<script lang="ts">
	import { CheckCircle2, ChevronDown, ChevronUp, RotateCcw, FileText } from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';

	let expanded = $state(false);
	const doneItems = $derived(ebb.doneToday);

	function formatTime(iso: string | null): string {
		if (!iso) return '';
		const d = new Date(iso);
		return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
	}
</script>

<footer class="done-footer" aria-label="Finished today">
	<button
		type="button"
		id="done-today-toggle"
		class="done-toggle"
		aria-expanded={expanded}
		onclick={() => (expanded = !expanded)}
	>
		<span class="done-summary">
			<CheckCircle2 size={14} />
			{#if doneItems.length === 0}
				<span>Nothing finished yet today — quiet waters</span>
			{:else}
				<span>
					<strong>{doneItems.length}</strong> finished today
				</span>
			{/if}
		</span>

		{#if doneItems.length > 0}
			<span class="done-chevron">
				{#if expanded}
					<ChevronUp size={14} />
				{:else}
					<ChevronDown size={14} />
				{/if}
			</span>
		{/if}
	</button>

	{#if expanded && doneItems.length > 0}
		<div class="done-list">
			{#each doneItems as item (item.id)}
				<div class="done-row">
					<button
						type="button"
						class="done-item-main"
						onclick={() => ebb.openNotes(item.id)}
					>
						<span class="done-title">{item.text}</span>
						{#if item.breadcrumb}
							<span class="done-crumb">— {item.breadcrumb}</span>
						{/if}
						{#if item.notes && item.notes.trim().length > 0}
							<span class="done-note-icon" title="Has notes"><FileText size={12} /></span>
						{/if}
					</button>

					<div class="done-row-meta">
						<span class="done-time">{formatTime(item.completedAt)}</span>
						<button
							type="button"
							class="undo-btn"
							title="Return to The Pile"
							onclick={() => ebb.undoDone(item.id)}
						>
							<RotateCcw size={12} />
							<span>Undo</span>
						</button>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</footer>

<style>
	.done-footer {
		width: 100%;
		border-top: 1px solid var(--border-hairline);
		padding-top: 12px;
	}

	.done-toggle {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 6px 8px;
		border-radius: var(--radius-sm);
		font-size: 0.84rem;
		color: var(--ink-muted);
		transition:
			background-color 140ms var(--ease-calm),
			color 140ms var(--ease-calm);
	}

	.done-toggle:hover {
		background: var(--bg-recessed);
		color: var(--ink-secondary);
	}

	.done-summary {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}

	.done-summary strong {
		color: var(--ink-primary);
		font-weight: 600;
	}

	.done-chevron {
		display: inline-flex;
		align-items: center;
	}

	.done-list {
		margin-top: 8px;
		padding: 6px 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
		animation: fadeIn 150ms var(--ease-calm);
	}

	.done-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 7px 10px;
		border-radius: var(--radius-sm);
		transition: background-color 140ms var(--ease-calm);
	}

	.done-row:hover {
		background: var(--bg-recessed);
	}

	.done-item-main {
		display: flex;
		align-items: baseline;
		gap: 7px;
		flex: 1;
		min-width: 0;
		text-align: left;
		padding: 0;
	}

	.done-title {
		font-size: 0.88rem;
		color: var(--ink-secondary);
		text-decoration: line-through;
		text-decoration-color: var(--border-strong);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.done-crumb {
		font-size: 0.8rem;
		color: var(--ink-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.done-note-icon {
		color: var(--ink-muted);
		display: inline-flex;
		flex-shrink: 0;
	}

	.done-row-meta {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-shrink: 0;
	}

	.done-time {
		font-family: var(--font-mono);
		font-size: 0.74rem;
		color: var(--ink-muted);
	}

	.undo-btn {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 3px 7px;
		border-radius: var(--radius-sm);
		font-size: 0.75rem;
		color: var(--ink-muted);
	}

	.undo-btn:hover {
		background: var(--bg-surface);
		color: var(--ink-primary);
	}
</style>
