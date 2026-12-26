<script lang="ts">
	import { X, ArrowLeftRight } from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';
	import type { ActiveSlotNumber } from '../types';

	const SLOT_NUMBERS: ActiveSlotNumber[] = [1, 2, 3];
	const incoming = $derived(ebb.pendingSwapItem);
</script>

{#if incoming}
	<div
		class="modal-backdrop"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) ebb.cancelSwap();
		}}
	>
		<div
			id="swap-slot-modal"
			class="swap-modal"
			role="dialog"
			aria-modal="true"
			aria-label="Swap Active 3 slot"
		>
			<div class="swap-head">
				<div class="swap-title">
					<ArrowLeftRight size={16} />
					<h2>Which slot should step back to the Pile?</h2>
				</div>
				<button type="button" class="icon-close" aria-label="Cancel swap" onclick={() => ebb.cancelSwap()}>
					<X size={18} />
				</button>
			</div>

			<p class="swap-incoming">
				Pulling in: <strong>{incoming.text}</strong>
			</p>

			<div class="swap-choices">
				{#each SLOT_NUMBERS.map((slotNum, idx) => ({ slotNum, current: ebb.activeSlots[idx] })) as { slotNum, current } (slotNum)}
					<button
						type="button"
						class="swap-choice"
						onclick={() => ebb.confirmSwapIntoSlot(slotNum)}
					>
						<span class="choice-num">0{slotNum}</span>
						<span class="choice-text">{current ? current.text : 'Open slot'}</span>
						<span class="choice-cue">Step back</span>
					</button>
				{/each}
			</div>
		</div>
	</div>
{/if}

<style>
	.modal-backdrop {
		position: fixed;
		inset: 0;
		z-index: 80;
		background: var(--bg-overlay);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 20px;
		animation: fadeIn 140ms var(--ease-calm);
	}

	.swap-modal {
		width: min(460px, 100%);
		background: var(--bg-surface);
		border: 1px solid var(--border-hairline);
		border-radius: var(--radius-xl);
		box-shadow: var(--shadow-modal);
		padding: 20px 22px;
		animation: riseIn 160ms var(--ease-calm);
	}

	.swap-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		margin-bottom: 8px;
	}

	.swap-title {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--ink-primary);
	}

	.swap-title h2 {
		margin: 0;
		font-family: var(--font-serif);
		font-size: 1.2rem;
		font-weight: 500;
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

	.swap-incoming {
		margin: 0 0 14px;
		font-size: 0.85rem;
		color: var(--ink-secondary);
	}

	.swap-choices {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.swap-choice {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		padding: 12px 14px;
		border-radius: var(--radius-md);
		background: var(--bg-canvas);
		border: 1px solid var(--border-hairline);
		text-align: left;
		transition:
			border-color 140ms ease,
			background-color 140ms ease;
	}

	.swap-choice:hover {
		border-color: var(--accent);
		background: var(--accent-tint);
	}

	.choice-num {
		font-family: var(--font-mono);
		font-size: 0.76rem;
		color: var(--ink-muted);
		flex-shrink: 0;
	}

	.choice-text {
		flex: 1;
		font-size: 0.9rem;
		font-weight: 500;
		color: var(--ink-primary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.choice-cue {
		font-size: 0.76rem;
		color: var(--ink-muted);
		flex-shrink: 0;
	}
</style>
