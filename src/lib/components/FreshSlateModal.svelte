<script lang="ts">
	import { Waves } from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';

	const staleSoftCount = $derived(
		ebb.workspaceItems.filter(
			(i) => i.kind === 'soft' && (i.status === 'active' || i.status === 'pile')
		).length
	);
	const anchorCount = $derived(ebb.upcomingAnchors.length + ebb.futureAnchors.length);
</script>

{#if ebb.freshSlatePromptOpen}
	<div class="modal-backdrop" role="presentation">
		<div
			id="fresh-slate-modal"
			class="fresh-modal"
			role="dialog"
			aria-modal="true"
			aria-label="Welcome back — fresh slate"
		>
			<div class="wave-badge">
				<Waves size={22} />
			</div>

			<h2>Welcome back to {ebb.activeWorkspace.name}.</h2>
			<p class="fresh-copy">
				It has been <strong>{ebb.freshSlateDaysAway} days</strong> since your last tide here.
				Instead of handing you a wall of overdue debt, Ebb can sweep
				<strong>{staleSoftCount} soft {staleSoftCount === 1 ? 'item' : 'items'}</strong> quietly into
				Compost so you can begin cleanly in seconds.
			</p>

			<p class="fresh-reassurance">
				Everything swept stays searchable and rescuable in one click.{#if anchorCount > 0}
					{' '}Your {anchorCount} real Hard {anchorCount === 1 ? 'Anchor' : 'Anchors'} will stay intact.
				{/if}
			</p>

			<div class="fresh-actions">
				<button
					type="button"
					id="accept-fresh-slate-btn"
					class="btn-primary"
					onclick={() => ebb.acceptFreshSlate()}
				>
					Sweep to a fresh slate
				</button>
				<button
					type="button"
					id="keep-current-slate-btn"
					class="btn-subtle"
					onclick={() => ebb.dismissFreshSlate()}
				>
					Keep where I left off
				</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.modal-backdrop {
		position: fixed;
		inset: 0;
		z-index: 90;
		background: var(--bg-overlay);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 20px;
		animation: fadeIn 180ms var(--ease-calm);
	}

	.fresh-modal {
		width: min(460px, 100%);
		background: var(--bg-surface);
		border: 1px solid var(--border-hairline);
		border-radius: var(--radius-xl);
		box-shadow: var(--shadow-modal);
		padding: 28px 26px 24px;
		text-align: center;
		animation: riseIn 200ms var(--ease-calm);
	}

	.wave-badge {
		width: 46px;
		height: 46px;
		border-radius: 50%;
		background: var(--accent-tint);
		color: var(--accent);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 14px;
	}

	h2 {
		margin: 0 0 10px;
		font-family: var(--font-serif);
		font-size: 1.65rem;
		font-weight: 500;
		color: var(--ink-primary);
	}

	.fresh-copy {
		margin: 0 0 10px;
		font-size: 0.93rem;
		line-height: 1.6;
		color: var(--ink-secondary);
	}

	.fresh-reassurance {
		margin: 0 0 22px;
		font-size: 0.82rem;
		color: var(--ink-muted);
	}

	.fresh-actions {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
</style>
