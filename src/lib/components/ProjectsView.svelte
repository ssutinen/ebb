<script lang="ts">
	import {
		ArrowLeft,
		Plus,
		AlertCircle,
		ReceiptText,
		ChevronRight,
		Briefcase
	} from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';
	import type { Project } from '../types';

	let tab = $state<'active' | 'archived'>('active');
	let newName = $state('');

	const activeProjects = $derived(
		ebb.workspaceProjects.filter((p) => p.status === 'active')
	);
	const archivedProjects = $derived(
		ebb.workspaceProjects.filter((p) => p.status !== 'active')
	);
	const visibleProjects = $derived(tab === 'active' ? activeProjects : archivedProjects);

	function handleCreate() {
		if (!newName.trim()) return;
		const created = ebb.createProject(newName);
		newName = '';
		if (created) {
			tab = 'active';
		}
	}

	function getTaskCounts(project: Project) {
		const attached = ebb.workspaceItems.filter((i) => i.projectId === project.id);
		const active = attached.filter((i) => i.status === 'active').length;
		const pile = attached.filter((i) => i.status === 'pile').length;
		const done = attached.filter((i) => i.status === 'done').length;
		return { active, pile, done, total: active + pile + done };
	}

	function summarizeBlockers(md: string): string {
		const cleaned = md
			.trim()
			.split('\n')
			.map((l) => l.replace(/^[-*#>\s]+/, '').trim())
			.filter(Boolean);
		return cleaned.join(' · ');
	}
</script>

<section id="projects-view" class="projects-view" aria-label="Projects">
	<div class="projects-top">
		<div class="projects-top-left">
			<button
				type="button"
				id="close-projects-view"
				class="back-link"
				onclick={() => ebb.closeProjects()}
			>
				<ArrowLeft size={15} />
				<span>Back to Active 3</span>
			</button>

			<div class="projects-title-row">
				<h1>Projects</h1>
				<div class="projects-tabs" role="tablist">
					<button
						type="button"
						id="tab-projects-active"
						role="tab"
						aria-selected={tab === 'active'}
						class={['tab-btn', tab === 'active' && 'active']}
						onclick={() => (tab = 'active')}
					>
						<span>Active</span>
						<span class="tab-count">{activeProjects.length}</span>
					</button>

					<button
						type="button"
						id="tab-projects-archived"
						role="tab"
						aria-selected={tab === 'archived'}
						class={['tab-btn', tab === 'archived' && 'active']}
						onclick={() => (tab = 'archived')}
					>
						<span>Paused &amp; Done</span>
						<span class="tab-count">{archivedProjects.length}</span>
					</button>
				</div>
			</div>
		</div>
	</div>

	<p class="projects-intro">
		Projects aren't tasks — they're lightweight threads you can attach tasks and blockers to.
		Active projects automatically appear in your Status Receipt, even when there's no progress yet.
	</p>

	<form
		class="new-project-bar"
		onsubmit={(e) => {
			e.preventDefault();
			handleCreate();
		}}
	>
		<input
			id="new-project-input"
			type="text"
			class="new-project-input"
			bind:value={newName}
			placeholder={`Start tracking a project in ${ebb.activeWorkspace.name}…`}
		/>
		<button type="submit" id="create-project-btn" class="btn-primary">
			<Plus size={14} />
			<span>Add project</span>
		</button>
	</form>

	{#if visibleProjects.length === 0}
		<div class="empty-projects">
			<Briefcase size={20} />
			{#if tab === 'active'}
				<p>No active projects in {ebb.activeWorkspace.name} yet.</p>
				<span>Add one above to track blockers and pull progress into Status Receipts.</span>
			{:else}
				<p>No paused or finished projects.</p>
				<span>Projects you pause or finish rest quietly here out of your receipts.</span>
			{/if}
		</div>
	{:else}
		<div class="project-list">
			{#each visibleProjects.map((project) => ({
				project,
				counts: getTaskCounts(project),
				blockerPreview: summarizeBlockers(project.blockers)
			})) as { project, counts, blockerPreview } (project.id)}
				<button
					type="button"
					id={`project-card-${project.id}`}
					class="project-card"
					onclick={() => ebb.openProjectDetail(project.id)}
				>
					<div class="project-card-main">
						<div class="project-header-line">
							<span class="project-name">{project.name}</span>
							{#if project.status !== 'active'}
								<span class="chip chip-neutral">{project.status}</span>
							{/if}
							{#if ebb.activeWorkspace?.enableReceipts && project.includeInReceipt && project.status === 'active'}
								<span class="receipt-tag" title="Automatically included in Status Receipts">
									<ReceiptText size={11} />
									In receipt
								</span>
							{/if}
						</div>

						<div class="project-counts">
							{#if counts.active === 0 && counts.pile === 0 && counts.done === 0}
								<span class="muted-count">No attached tasks yet · will report "No progress"</span>
							{:else}
								{#if counts.active > 0}
									<span><strong>{counts.active}</strong> active</span>
								{/if}
								{#if counts.pile > 0}
									<span><strong>{counts.pile}</strong> in Pile</span>
								{/if}
								{#if counts.done > 0}
									<span><strong>{counts.done}</strong> done</span>
								{/if}
							{/if}
						</div>

						{#if blockerPreview}
							<div class="blocker-strip">
								<AlertCircle size={13} />
								<span class="blocker-text">{blockerPreview}</span>
							</div>
						{/if}
					</div>

					<span class="card-arrow" aria-hidden="true">
						<ChevronRight size={17} />
					</span>
				</button>
			{/each}
		</div>
	{/if}
</section>

<style>
	.projects-view {
		width: 100%;
		max-width: 780px;
		margin: 0 auto;
		animation: fadeIn 180ms var(--ease-calm);
	}

	.projects-top {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 14px;
		margin-bottom: 12px;
	}

	.projects-top-left {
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

	.projects-title-row {
		display: flex;
		align-items: center;
		gap: 16px;
		flex-wrap: wrap;
	}

	.projects-title-row h1 {
		margin: 0;
		font-family: var(--font-serif);
		font-size: 1.65rem;
		font-weight: 500;
		letter-spacing: -0.015em;
		line-height: 1.2;
		color: var(--ink-primary);
	}

	.projects-tabs {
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

	.projects-intro {
		margin: 0 0 18px;
		font-size: 0.86rem;
		color: var(--ink-muted);
		line-height: 1.55;
	}

	.new-project-bar {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 18px;
	}

	.new-project-input {
		flex: 1;
		padding: 10px 14px;
		border-radius: var(--radius-md);
		border: 1px solid var(--border-hairline);
		background: var(--bg-surface);
		font-size: 0.92rem;
		color: var(--ink-primary);
		outline: none;
		transition: border-color 150ms ease;
	}

	.new-project-input:focus {
		border-color: var(--accent);
	}

	.project-list {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.project-card {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 14px;
		padding: 16px 18px;
		border-radius: var(--radius-lg);
		background: var(--bg-surface);
		border: 1px solid var(--border-hairline);
		box-shadow: var(--shadow-card);
		text-align: left;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease,
			transform 150ms var(--ease-calm);
	}

	.project-card:hover {
		border-color: var(--border-strong);
		box-shadow: var(--shadow-card-hover);
		transform: translateY(-1px);
	}

	.project-card-main {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 7px;
	}

	.project-header-line {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}

	.project-name {
		font-family: var(--font-serif);
		font-size: 1.22rem;
		font-weight: 500;
		color: var(--ink-primary);
		line-height: 1.3;
	}

	.project-card:hover .project-name {
		color: var(--accent);
	}

	.receipt-tag {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 2px 8px;
		border-radius: 999px;
		font-size: 0.72rem;
		font-weight: 500;
		background: var(--accent-tint);
		color: var(--accent);
	}

	.project-counts {
		display: flex;
		align-items: center;
		gap: 12px;
		font-size: 0.81rem;
		color: var(--ink-secondary);
		flex-wrap: wrap;
	}

	.muted-count {
		color: var(--ink-muted);
		font-style: italic;
	}

	.blocker-strip {
		display: flex;
		align-items: center;
		gap: 7px;
		padding: 7px 11px;
		border-radius: var(--radius-sm);
		background: var(--anchor-surface);
		border: 1px solid var(--anchor-border);
		color: var(--anchor-ink);
		font-size: 0.82rem;
		line-height: 1.4;
	}

	.blocker-text {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.card-arrow {
		color: var(--ink-muted);
		flex-shrink: 0;
	}

	.empty-projects {
		padding: 52px 20px;
		text-align: center;
		color: var(--ink-muted);
		background: var(--bg-recessed);
		border: 1px dashed var(--border-dashed);
		border-radius: var(--radius-xl);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
	}

	.empty-projects p {
		margin: 0;
		font-family: var(--font-serif);
		font-size: 1.18rem;
		color: var(--ink-secondary);
	}

	.empty-projects span {
		font-size: 0.84rem;
	}
</style>
