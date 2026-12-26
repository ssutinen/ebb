<script lang="ts">
	import {
		ArrowLeft,
		AlertCircle,
		ReceiptText,
		Plus,
		ArrowUpRight,
		Check,
		Unlink,
		Trash2
	} from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';
	import InlineMarkdownEditor from './InlineMarkdownEditor.svelte';
	import type { ProjectStatus } from '../types';

	const project = $derived(ebb.activeProject);

	const attachedItems = $derived(
		project
			? ebb.workspaceItems
					.filter((i) => i.projectId === project.id && i.status !== 'composted')
					.sort((a, b) => {
						const order = { active: 0, pile: 1, done: 2, composted: 3 };
						return order[a.status] - order[b.status];
					})
			: []
	);

	const attachableItems = $derived(
		project
			? ebb.workspaceItems.filter(
					(i) => i.projectId === null && (i.status === 'active' || i.status === 'pile')
				)
			: []
	);

	let newTaskText = $state('');
	let selectedAttachId = $state('');

	function handleAddTask() {
		if (!project || !newTaskText.trim()) return;
		ebb.captureItem({
			text: newTaskText.trim(),
			kind: 'soft',
			deadlineAt: null,
			energy: null,
			contextCue: null,
			includeInReceipt: project.includeInReceipt,
			projectId: project.id
		});
		newTaskText = '';
	}

	function handleAttachExisting() {
		if (!project || !selectedAttachId) return;
		ebb.updateItem(selectedAttachId, { projectId: project.id });
		selectedAttachId = '';
	}

	const STATUS_OPTIONS: { value: ProjectStatus; label: string }[] = [
		{ value: 'active', label: 'Active' },
		{ value: 'paused', label: 'Paused' },
		{ value: 'done', label: 'Done' }
	];
</script>

{#if project}
	<div
		id="project-workspace"
		class="focus-canvas"
		role="dialog"
		aria-modal="true"
		aria-label={`Project workspace: ${project.name}`}
	>
		<div class="focus-shell">
			<header class="focus-topbar">
				<div class="topbar-left">
					<button
						type="button"
						id="close-project-workspace"
						class="back-btn"
						onclick={() => ebb.closeProjectDetail()}
					>
						<ArrowLeft size={15} />
						<span>Back to Projects</span>
						<span class="kbd-hint">Esc</span>
					</button>
				</div>

				<div class="topbar-actions">
					<div class="status-pills" role="group" aria-label="Project status">
						{#each STATUS_OPTIONS as opt (opt.value)}
							<button
								type="button"
								class={['status-pill', project.status === opt.value && 'active']}
								onclick={() => ebb.setProjectStatus(project.id, opt.value)}
							>
								{opt.label}
							</button>
						{/each}
					</div>

					{#if ebb.activeWorkspace?.enableReceipts}
						<button
							type="button"
							class={['receipt-toggle', project.includeInReceipt && 'active']}
							onclick={() =>
								ebb.updateProject(project.id, { includeInReceipt: !project.includeInReceipt })}
						>
							<ReceiptText size={13} />
							<span>In receipt</span>
						</button>
					{/if}
				</div>
			</header>

			<div class="focus-scroll">
				<div class="focus-sheet">
					<input
						type="text"
						id="project-name-input"
						class="title-input"
						value={project.name}
						aria-label="Project name"
						oninput={(e) => ebb.updateProject(project.id, { name: e.currentTarget.value })}
					/>

					<div class="blockers-box">
						<div class="blockers-head">
							<AlertCircle size={14} />
							<span>Things blocking progress</span>
							<span class="head-hint">· pulled directly into Status Receipts</span>
						</div>
						<InlineMarkdownEditor
							itemKey={`project-blockers-${project.id}`}
							value={project.blockers}
							compact={true}
							placeholder="Waiting on approvals, external dependencies, unanswered questions…"
							onchange={(md) => ebb.updateProject(project.id, { blockers: md })}
						/>
					</div>

					<div class="attached-section">
						<div class="section-head">
							<span class="field-label">
								Attached tasks <span class="label-hint">· {attachedItems.length} in this project</span>
							</span>
						</div>

						<form
							class="add-task-row"
							onsubmit={(e) => {
								e.preventDefault();
								handleAddTask();
							}}
						>
							<input
								id="project-new-task-input"
								type="text"
								class="inline-input"
								bind:value={newTaskText}
								placeholder="Drop a new task attached to this project…"
							/>
							<button type="submit" class="btn-subtle">
								<Plus size={14} />
								<span>Add task</span>
							</button>
						</form>

						{#if attachableItems.length > 0}
							<div class="attach-existing-row">
								<select
									class="attach-select"
									aria-label="Attach an existing task"
									bind:value={selectedAttachId}
									onchange={handleAttachExisting}
								>
									<option value="">Attach an existing task from {ebb.activeWorkspace.name}…</option>
									{#each attachableItems as candidate (candidate.id)}
										<option value={candidate.id}>{candidate.text}</option>
									{/each}
								</select>
							</div>
						{/if}

						{#if attachedItems.length === 0}
							<p class="empty-tasks">
								No tasks attached yet. When included in a Status Receipt, this project will cleanly
								report <strong>No progress</strong> alongside any blockers above.
							</p>
						{:else}
							<div class="task-list">
								{#each attachedItems as item (item.id)}
									<div class={['task-row', item.status === 'done' && 'done-row']}>
										<button
											type="button"
											class="task-main"
											onclick={() => ebb.openNotes(item.id)}
										>
											<span class={`mini-status status-${item.status}`}>
												{item.status === 'active' ? `Slot 0${item.activeSlot}` : item.status}
											</span>
											<span class="task-title">{item.text}</span>
											{#if item.breadcrumb}
												<span class="task-crumb">↳ {item.breadcrumb}</span>
											{/if}
										</button>

										<div class="task-actions">
											{#if item.status === 'pile'}
												<button
													type="button"
													class="mini-btn"
													title="Pull into Active 3"
													onclick={() => ebb.requestPromoteToActive(item.id)}
												>
													<ArrowUpRight size={13} />
												</button>
											{/if}
											{#if item.status !== 'done'}
												<button
													type="button"
													class="mini-btn"
													title="Mark done"
													onclick={() => ebb.markDone(item.id)}
												>
													<Check size={13} />
												</button>
											{/if}
											<button
												type="button"
												class="mini-btn"
												title="Detach from project (keeps task)"
												onclick={() => ebb.updateItem(item.id, { projectId: null })}
											>
												<Unlink size={13} />
											</button>
										</div>
									</div>
								{/each}
							</div>
						{/if}
					</div>

					<div class="notes-surface">
						<span class="field-label">
							Project notes <span class="label-hint">· live Markdown, kept private from receipts</span>
						</span>
						<InlineMarkdownEditor
							itemKey={`project-notes-${project.id}`}
							value={project.notes ?? ''}
							compact={true}
							placeholder="Goals, links, key stakeholders, rough context…"
							onchange={(md) => ebb.updateProject(project.id, { notes: md || null })}
						/>
					</div>

					<footer class="sheet-footer">
						<button
							type="button"
							class="quiet-danger"
							onclick={() => ebb.deleteProject(project.id)}
						>
							<Trash2 size={14} />
							<span>Delete project (tasks stay in workspace)</span>
						</button>
					</footer>
				</div>
			</div>
		</div>
	</div>
{/if}

<style>
	.focus-canvas {
		position: fixed;
		inset: 0;
		z-index: 55;
		background-color: var(--bg-canvas);
		background-image:
			radial-gradient(ellipse 80% 50% at 50% -10%, var(--bg-canvas-accent), transparent 70%),
			radial-gradient(ellipse 60% 40% at 90% 100%, var(--accent-tint), transparent 65%);
		display: flex;
		flex-direction: column;
		animation: fadeIn 180ms var(--ease-calm);
	}

	.focus-shell {
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: column;
	}

	.focus-topbar {
		width: 100%;
		max-width: 840px;
		margin: 0 auto;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 18px 24px 12px;
		flex-wrap: wrap;
	}

	.topbar-left,
	.topbar-actions {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}

	.back-btn {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		padding: 6px 10px 6px 8px;
		border-radius: var(--radius-sm);
		font-size: 0.85rem;
		font-weight: 500;
		color: var(--ink-secondary);
	}

	.back-btn:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.status-pills {
		display: inline-flex;
		padding: 3px;
		border-radius: 999px;
		background: var(--bg-recessed);
		border: 1px solid var(--border-hairline);
	}

	.status-pill {
		padding: 4px 10px;
		border-radius: 999px;
		font-size: 0.77rem;
		font-weight: 500;
		color: var(--ink-muted);
	}

	.status-pill.active {
		background: var(--bg-surface);
		color: var(--ink-primary);
		box-shadow: 0 1px 2px rgba(24, 30, 33, 0.08);
	}

	.receipt-toggle {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 5px 11px;
		border-radius: 999px;
		font-size: 0.78rem;
		font-weight: 500;
		color: var(--ink-secondary);
		background: var(--bg-surface);
		border: 1px solid var(--border-hairline);
	}

	.receipt-toggle.active {
		background: var(--accent-tint);
		border-color: var(--accent);
		color: var(--accent);
	}

	.focus-scroll {
		flex: 1;
		overflow-y: auto;
		padding: 8px 24px 48px;
	}

	.focus-sheet {
		width: 100%;
		max-width: 792px;
		margin: 0 auto;
		background: var(--bg-surface);
		border: 1px solid var(--border-hairline);
		border-radius: var(--radius-xl);
		box-shadow: var(--shadow-card);
		padding: 32px 38px 24px;
		display: flex;
		flex-direction: column;
		gap: 24px;
		animation: riseIn 200ms var(--ease-calm);
	}

	.title-input {
		width: 100%;
		border: none;
		background: transparent;
		font-family: var(--font-serif);
		font-size: 1.85rem;
		font-weight: 500;
		line-height: 1.25;
		letter-spacing: -0.018em;
		color: var(--ink-primary);
		outline: none;
		padding: 0;
	}

	.blockers-box {
		background: var(--anchor-surface);
		border: 1px solid var(--anchor-border);
		border-radius: var(--radius-lg);
		padding: 14px 16px;
	}

	.blockers-head {
		display: flex;
		align-items: center;
		gap: 7px;
		font-size: 0.76rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--anchor-ink);
		margin-bottom: 8px;
	}

	.head-hint {
		font-weight: 400;
		text-transform: none;
		letter-spacing: 0;
		color: var(--ink-muted);
	}

	.field-label {
		display: block;
		font-size: 0.74rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.055em;
		color: var(--ink-muted);
		margin-bottom: 10px;
	}

	.label-hint {
		font-weight: 400;
		text-transform: none;
		letter-spacing: 0;
	}

	.attached-section {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.add-task-row {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.inline-input,
	.attach-select {
		flex: 1;
		padding: 8px 12px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--border-hairline);
		background: var(--bg-canvas);
		font-size: 0.86rem;
		color: var(--ink-primary);
		outline: none;
	}

	.inline-input:focus,
	.attach-select:focus {
		border-color: var(--accent);
	}

	.attach-existing-row {
		display: flex;
	}

	.attach-select {
		font-size: 0.82rem;
		color: var(--ink-secondary);
		cursor: pointer;
	}

	.empty-tasks {
		margin: 4px 0 0;
		padding: 14px 16px;
		border-radius: var(--radius-md);
		background: var(--bg-canvas);
		border: 1px dashed var(--border-dashed);
		font-size: 0.84rem;
		color: var(--ink-muted);
	}

	.task-list {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.task-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 10px 12px;
		border-radius: var(--radius-md);
		background: var(--bg-canvas);
		border: 1px solid var(--border-hairline);
	}

	.task-row.done-row {
		opacity: 0.72;
	}

	.task-main {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: baseline;
		gap: 8px;
		text-align: left;
		padding: 0;
		flex-wrap: wrap;
	}

	.mini-status {
		font-family: var(--font-mono);
		font-size: 0.69rem;
		padding: 2px 6px;
		border-radius: 999px;
		text-transform: capitalize;
		background: var(--bg-recessed);
		color: var(--ink-secondary);
		flex-shrink: 0;
	}

	.mini-status.status-active {
		background: var(--accent-tint);
		color: var(--accent);
	}

	.mini-status.status-done {
		background: var(--sage-pill);
		color: var(--sage-ink);
	}

	.task-title {
		font-size: 0.9rem;
		font-weight: 500;
		color: var(--ink-primary);
	}

	.task-row.done-row .task-title {
		text-decoration: line-through;
		text-decoration-color: var(--border-strong);
	}

	.task-crumb {
		font-size: 0.8rem;
		color: var(--ink-secondary);
	}

	.task-actions {
		display: flex;
		align-items: center;
		gap: 4px;
		flex-shrink: 0;
	}

	.mini-btn {
		width: 26px;
		height: 26px;
		border-radius: var(--radius-sm);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--ink-muted);
	}

	.mini-btn:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.notes-surface {
		padding-top: 8px;
		border-top: 1px solid var(--border-hairline);
	}

	.sheet-footer {
		padding-top: 14px;
		border-top: 1px solid var(--border-hairline);
		display: flex;
		justify-content: flex-end;
	}

	.quiet-danger {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 10px;
		border-radius: var(--radius-sm);
		font-size: 0.8rem;
		color: var(--ink-muted);
	}

	.quiet-danger:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	@media (max-width: 640px) {
		.focus-sheet {
			padding: 22px 18px;
		}

		.title-input {
			font-size: 1.45rem;
		}
	}
</style>
