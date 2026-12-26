<script lang="ts">
	import {
		X,
		ArrowUpRight,
		SkipForward,
		Wind,
		BatteryLow,
		FileText,
		Sparkles,
		PenLine
	} from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';
	import {
		isThinItem,
		needsShaping,
		pickOneFromPile,
		type PickOneFilterMode
	} from '../engine/slots';

	let mode = $state<PickOneFilterMode>('any');
	let passedIds = $state<string[]>([]);

	$effect(() => {
		if (ebb.pickOneOpen) {
			mode = ebb.pickOneInitialMode;
			passedIds = [];
		}
	});

	const roughCount = $derived(
		ebb.pileItems.filter((i) => isThinItem(i)).length
	);

	const selection = $derived(
		pickOneFromPile(
			ebb.workspaceItems,
			ebb.settings,
			{ mode, passedIds },
			ebb.now
		)
	);

	const itemNeedsShaping = $derived(
		selection.item ? needsShaping(selection.item, ebb.settings, ebb.now) : false
	);

	function close() {
		ebb.pickOneOpen = false;
		ebb.pickOneInitialMode = 'any';
		passedIds = [];
	}

	function setMode(next: PickOneFilterMode) {
		mode = next;
		passedIds = [];
	}

	function handlePass() {
		if (!selection.item) return;
		ebb.passItem(selection.item.id);
		if (selection.wrapped) {
			passedIds = [selection.item.id];
		} else {
			passedIds = [...passedIds, selection.item.id];
		}
	}

	function handlePull() {
		if (!selection.item) return;
		const id = selection.item.id;
		close();
		ebb.requestPromoteToActive(id);
	}

	function handleShape() {
		if (!selection.item) return;
		const id = selection.item.id;
		close();
		ebb.openNotes(id, true);
	}

	function handleLetGo() {
		if (!selection.item) return;
		ebb.dropItem(selection.item.id);
	}
</script>

{#if ebb.pickOneOpen}
	<div
		class="modal-backdrop"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) close();
		}}
	>
		<div
			id="pick-one-modal"
			class="pick-modal"
			role="dialog"
			aria-modal="true"
			aria-label="Just hand me one"
		>
			<div class="pick-head">
				<div class="pick-title-wrap">
					<h2>{mode === 'shape' ? 'Shape a rough capture' : 'Just hand me one'}</h2>
					<span class="pick-sub">
						{#if mode === 'shape'}
							Spend 2 minutes clarifying a bare capture — you don't have to finish it now
						{:else}
							One option at a time — skip browsing the backlog
						{/if}
					</span>
				</div>
				<button type="button" class="icon-close" aria-label="Close" onclick={close}>
					<X size={18} />
				</button>
			</div>

			<div class="filter-bar" role="group" aria-label="Picker mode">
				<button
					type="button"
					id="filter-any"
					class={['filter-pill', mode === 'any' && 'active']}
					onclick={() => setMode('any')}
				>
					<Sparkles size={13} />
					<span>Any energy</span>
				</button>

				<button
					type="button"
					id="filter-low-battery"
					class={['filter-pill', mode === 'low' && 'active']}
					onclick={() => setMode('low')}
				>
					<BatteryLow size={14} />
					<span>Low Battery</span>
				</button>

				<button
					type="button"
					id="filter-needs-shaping"
					class={['filter-pill', mode === 'shape' && 'active']}
					onclick={() => setMode('shape')}
				>
					<PenLine size={13} />
					<span>Needs shaping</span>
					{#if roughCount > 0}
						<span class="pill-count">{roughCount}</span>
					{/if}
				</button>
			</div>

			{#if selection.item}
				<div class={['candidate-card', (mode === 'shape' || itemNeedsShaping) && 'shaping-card']}>
					<div class="candidate-meta">
						{#if selection.item.energy === 'low'}
							<span class="chip chip-low">Low Battery</span>
						{:else if selection.item.energy === 'focus'}
							<span class="chip chip-focus">Focus</span>
						{/if}
						{#if selection.item.contextCue}
							<span class="chip chip-neutral">{selection.item.contextCue}</span>
						{/if}
						{#if selection.item.notes && selection.item.notes.trim().length > 0}
							<button
								type="button"
								class="note-peek-btn"
								onclick={() => {
									const id = selection.item?.id;
									close();
									if (id) ebb.openNotes(id);
								}}
							>
								<FileText size={12} />
								<span>View notes</span>
							</button>
						{/if}
					</div>

					<p class="candidate-text">{selection.item.text}</p>

					{#if selection.item.breadcrumb}
						<p class="candidate-crumb">↳ {selection.item.breadcrumb}</p>
					{/if}

					{#if mode === 'shape'}
						<p class="shape-prompt">
							{#if selection.item.bounceCount >= 2}
								Stepped past {selection.item.bounceCount}× with no details yet — drop a rough first
								step, link, or a few bullets to make it easier to start later.
							{:else}
								Bare capture — jot a 1-line first step or a couple rough notes so it's ready when
								you have time.
							{/if}
						</p>
					{:else if itemNeedsShaping}
						<p class="shape-prompt">
							{#if selection.item.bounceCount >= 2}
								You've stepped past this {selection.item.bounceCount}× — does it need a smaller
								first step in the breadcrumb, or is it safe to let go?
							{:else}
								Still a rough capture with no notes — spending 2 minutes shaping it often unlocks it.
							{/if}
						</p>
					{/if}
				</div>

				<div class="pick-actions">
					{#if mode === 'shape'}
						<button
							type="button"
							id="pick-shape-btn"
							class="btn-primary pull-btn"
							onclick={handleShape}
						>
							<PenLine size={15} />
							<span>Shape in Workspace</span>
						</button>

						<button type="button" id="pick-pull-btn" class="btn-subtle" onclick={handlePull}>
							<ArrowUpRight size={14} />
							<span>Active</span>
						</button>
					{:else}
						<button
							type="button"
							id="pick-pull-btn"
							class="btn-primary pull-btn"
							onclick={handlePull}
						>
							<ArrowUpRight size={15} />
							<span>Pull into Active</span>
						</button>

						{#if itemNeedsShaping}
							<button type="button" id="pick-shape-btn" class="btn-subtle" onclick={handleShape}>
								<PenLine size={14} />
								<span>Shape</span>
							</button>
						{/if}
					{/if}

					<button type="button" id="pick-pass-btn" class="btn-subtle" onclick={handlePass}>
						<SkipForward size={14} />
						<span>Pass</span>
					</button>

					<button type="button" id="pick-drop-btn" class="btn-ghost" onclick={handleLetGo}>
						<Wind size={14} />
						<span>Let it go</span>
					</button>
				</div>

				<div class="pick-foot">
					<span>
						{selection.poolCount} {selection.poolCount === 1 ? 'item' : 'items'} in
						{#if mode === 'low'}
							Low Battery
						{:else if mode === 'shape'}
							Needs shaping
						{:else}
							{ebb.activeWorkspace.name}
						{/if}
						pool
					</span>
				</div>
			{:else}
				<div class="empty-pick">
					{#if mode === 'shape'}
						<p>Everything in The Pile is already shaped.</p>
						<span>Every waiting item has notes or a breadcrumb — nothing rough left to clarify.</span>
					{:else if mode === 'low'}
						<p>No Low Battery items waiting in The Pile.</p>
						<span>
							Try switching to <strong>Any energy</strong>, or tag future easy tasks with
							<code>!low</code>.
						</span>
					{:else}
						<p>The Pile is completely clear.</p>
						<span>Enjoy the quiet, or capture something new at the top.</span>
					{/if}
				</div>
			{/if}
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

	.pick-modal {
		width: min(540px, 100%);
		background: var(--bg-surface);
		border: 1px solid var(--border-hairline);
		border-radius: var(--radius-xl);
		box-shadow: var(--shadow-modal);
		padding: 22px 24px 18px;
		animation: riseIn 180ms var(--ease-calm);
	}

	.pick-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 16px;
	}

	.pick-title-wrap h2 {
		margin: 0;
		font-family: var(--font-serif);
		font-size: 1.4rem;
		font-weight: 500;
		line-height: 1.2;
	}

	.pick-sub {
		display: block;
		margin-top: 3px;
		font-size: 0.82rem;
		color: var(--ink-muted);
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

	.filter-bar {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 2px;
		padding: 3px;
		border-radius: 999px;
		background: var(--bg-recessed);
		border: 1px solid var(--border-hairline);
		margin-bottom: 18px;
	}

	.filter-pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 12px;
		border-radius: 999px;
		font-size: 0.8rem;
		font-weight: 500;
		color: var(--ink-secondary);
		transition:
			background-color 140ms ease,
			color 140ms ease;
	}

	.filter-pill.active {
		background: var(--bg-surface);
		color: var(--ink-primary);
		box-shadow: 0 1px 3px rgba(24, 30, 33, 0.08);
	}

	.pill-count {
		font-family: var(--font-mono);
		font-size: 0.72rem;
		color: var(--ink-muted);
	}

	.candidate-card {
		background: var(--bg-canvas);
		border: 1px solid var(--border-hairline);
		border-radius: var(--radius-lg);
		padding: 20px;
		margin-bottom: 18px;
	}

	.candidate-card.shaping-card {
		border-color: var(--border-strong);
	}

	.candidate-meta {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
		margin-bottom: 10px;
	}

	.candidate-meta:empty {
		display: none;
	}

	.note-peek-btn {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 0.75rem;
		color: var(--accent);
		padding: 2px 7px;
		border-radius: 999px;
		background: var(--accent-tint);
	}

	.candidate-text {
		margin: 0;
		font-family: var(--font-serif);
		font-size: 1.32rem;
		line-height: 1.4;
		color: var(--ink-primary);
	}

	.candidate-crumb {
		margin: 10px 0 0;
		font-size: 0.85rem;
		color: var(--ink-secondary);
	}

	.shape-prompt {
		margin: 12px 0 0;
		padding-top: 11px;
		border-top: 1px dashed var(--border-dashed);
		font-size: 0.82rem;
		line-height: 1.5;
		color: var(--ink-secondary);
	}

	.pick-actions {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}

	.pull-btn {
		flex: 1;
		min-width: 160px;
	}

	.pick-foot {
		margin-top: 14px;
		text-align: center;
		font-size: 0.76rem;
		color: var(--ink-muted);
	}

	.empty-pick {
		padding: 28px 12px 14px;
		text-align: center;
		color: var(--ink-muted);
	}

	.empty-pick p {
		margin: 0 0 6px;
		font-family: var(--font-serif);
		font-size: 1.15rem;
		color: var(--ink-primary);
	}

	.empty-pick span {
		font-size: 0.84rem;
	}

	.empty-pick code {
		font-family: var(--font-mono);
		font-size: 0.8rem;
		padding: 1px 5px;
		border-radius: 4px;
		background: var(--bg-recessed);
	}
</style>
