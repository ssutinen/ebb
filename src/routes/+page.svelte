<script lang="ts">
	import { onMount } from 'svelte';
	import {
		Layers,
		ReceiptText,
		SlidersHorizontal,
		Moon,
		Sun,
		Waves,
		Briefcase,
		HardDrive
	} from '@lucide/svelte';
	import { ebb } from '../lib/state/ebb.svelte';
	import CaptureBar from '#lib/components/CaptureBar.svelte';
	import AnchorsStrip from '#lib/components/AnchorsStrip.svelte';
	import ActiveSlots from '#lib/components/ActiveSlots.svelte';
	import DoneTodayFooter from '#lib/components/DoneTodayFooter.svelte';
	import NoteDrawer from '#lib/components/NoteDrawer.svelte';
	import PileDrawer from '#lib/components/PileDrawer.svelte';
	import ProjectsView from '#lib/components/ProjectsView.svelte';
	import ProjectWorkspace from '#lib/components/ProjectWorkspace.svelte';
	import PickOneModal from '#lib/components/PickOneModal.svelte';
	import SwapSlotModal from '#lib/components/SwapSlotModal.svelte';
	import ReceiptModal from '#lib/components/ReceiptModal.svelte';
	import FreshSlateModal from '#lib/components/FreshSlateModal.svelte';
	import SettingsModal from '#lib/components/SettingsModal.svelte';

	let captureBar: ReturnType<typeof CaptureBar> | undefined = $state();

	const todayFormatted = $derived(
		ebb.now.toLocaleDateString([], {
			weekday: 'long',
			month: 'long',
			day: 'numeric'
		})
	);

	onMount(() => {
		const cleanupStore = ebb.init();

		function handleGlobalKeydown(e: KeyboardEvent) {
			const target = e.target as HTMLElement | null;
			const isTypingField =
				target &&
				(target.tagName === 'INPUT' ||
					target.tagName === 'TEXTAREA' ||
					target.isContentEditable);

			// Cmd/Ctrl + K always focuses Capture Bar
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
				e.preventDefault();
				captureBar?.focusCapture(false);
				return;
			}

			// "/" focuses Capture Bar when not currently typing
			if (e.key === '/' && !isTypingField && !e.metaKey && !e.ctrlKey && !e.altKey) {
				e.preventDefault();
				captureBar?.focusCapture(false);
				return;
			}

			// Alt + 1..9 switches between workspaces quickly
			if (e.altKey && !e.metaKey && !e.ctrlKey && e.key >= '1' && e.key <= '9') {
				const idx = parseInt(e.key, 10) - 1;
				const targetWs = ebb.workspaces[idx];
				if (targetWs) {
					e.preventDefault();
					ebb.switchWorkspace(targetWs.id);
				}
				return;
			}

			// Escape closes topmost modal/drawer calmly
			if (e.key === 'Escape') {
				if (ebb.pendingSwapItemId) {
					ebb.cancelSwap();
				} else if (ebb.activeNoteItemId) {
					ebb.closeNotes();
				} else if (ebb.activeProjectId) {
					ebb.closeProjectDetail();
				} else if (ebb.pickOneOpen) {
					ebb.pickOneOpen = false;
				} else if (ebb.receiptOpen) {
					ebb.receiptOpen = false;
				} else if (ebb.settingsOpen) {
					ebb.settingsOpen = false;
				} else if (ebb.pileOpen) {
					ebb.closePile();
				} else if (ebb.projectsOpen) {
					ebb.closeProjects();
				}
			}
		}

		window.addEventListener('keydown', handleGlobalKeydown);
		return () => {
			window.removeEventListener('keydown', handleGlobalKeydown);
			cleanupStore();
		};
	});
</script>

<div class="ebb-shell">
	<header class="ebb-header">
		<div class="brand-cluster">
			<button
				type="button"
				class="brand-home-btn"
				title="Return to Active 3"
				onclick={() => ebb.goToActive3()}
			>
				<span class="brand-mark" aria-hidden="true">
					<Waves size={17} />
				</span>
				<span class="brand-name">ebb</span>
			</button>

			<div class="workspace-switcher" role="tablist" aria-label="Switch workspace">
				{#each ebb.workspaces as ws, idx (ws.id)}
					<button
						type="button"
						id={`workspace-tab-${ws.id}`}
						role="tab"
						aria-selected={ws.id === ebb.activeWorkspaceId}
						class={['ws-pill', ws.id === ebb.activeWorkspaceId && 'active']}
						title={`Switch to ${ws.name} (Alt+${idx + 1})`}
						onclick={() => ebb.switchWorkspace(ws.id)}
					>
						{ws.name}
					</button>
				{/each}
			</div>

			<span class="brand-date">{todayFormatted}</span>
		</div>

		<nav class="header-nav" aria-label="Workspace tools">
			<button
				type="button"
				id="open-pile-btn"
				class={['nav-btn', ebb.pileOpen && 'nav-active']}
				aria-pressed={ebb.pileOpen}
				onclick={() => (ebb.pileOpen ? ebb.closePile() : ebb.openPile('pile'))}
			>
				<Layers size={15} />
				<span>The Pile</span>
				{#if ebb.pileItems.length > 0}
					<span class="quiet-count">{ebb.pileItems.length}</span>
				{/if}
			</button>

			<button
				type="button"
				id="open-projects-btn"
				class={['nav-btn', ebb.projectsOpen && 'nav-active']}
				aria-pressed={ebb.projectsOpen}
				onclick={() => (ebb.projectsOpen ? ebb.closeProjects() : ebb.openProjects())}
			>
				<Briefcase size={15} />
				<span>Projects</span>
				{#if ebb.activeWorkspaceProjects.length > 0}
					<span class="quiet-count">{ebb.activeWorkspaceProjects.length}</span>
				{/if}
			</button>

			{#if ebb.activeWorkspace?.enableReceipts}
				<button
					type="button"
					id="open-receipt-btn"
					class="nav-btn"
					onclick={() => (ebb.receiptOpen = true)}
				>
					<ReceiptText size={15} />
					<span>Receipt</span>
				</button>
			{/if}

			{#if ebb.fileSyncStatus === 'needs-permission'}
				<button
					type="button"
					id="header-reconnect-file-btn"
					class="reconnect-pill"
					title={`Resume auto-syncing to ${ebb.linkedFileName}`}
					onclick={() => ebb.reconnectLocalFile()}
				>
					<HardDrive size={13} />
					<span>Reconnect file</span>
				</button>
			{/if}

			<button
				type="button"
				id="open-settings-btn"
				class="nav-icon-btn"
				title="Workspaces, Tide & Storage"
				aria-label="Settings"
				onclick={() => (ebb.settingsOpen = true)}
			>
				<SlidersHorizontal size={15} />
			</button>

			<button
				type="button"
				id="theme-toggle-btn"
				class="nav-icon-btn"
				title={ebb.theme === 'dark' ? 'Switch to Coastal Linen (Light)' : 'Switch to Night Tide (Dark)'}
				aria-label="Toggle color theme"
				onclick={() => ebb.toggleTheme()}
			>
				{#if ebb.theme === 'dark'}
					<Sun size={15} />
				{:else}
					<Moon size={15} />
				{/if}
			</button>
		</nav>
	</header>

	<div class="pinned-capture">
		<CaptureBar bind:this={captureBar} />
	</div>

	<main class="ebb-main">
		{#if ebb.pileOpen}
			<PileDrawer />
		{:else if ebb.projectsOpen}
			<ProjectsView />
		{:else}
			<AnchorsStrip />
			<ActiveSlots />
			<DoneTodayFooter />
		{/if}
	</main>

	<!-- Distraction-free Task & Project Workspaces + Calm Modals -->
	<ProjectWorkspace />
	<NoteDrawer />
	<PickOneModal />
	<SwapSlotModal />
	<ReceiptModal />
	<FreshSlateModal />
	<SettingsModal />

	{#if ebb.toastMessage}
		<div class="ebb-toast" role="status" aria-live="polite">
			{ebb.toastMessage}
		</div>
	{/if}
</div>

<style>
	.ebb-shell {
		min-height: 100vh;
		display: flex;
		flex-direction: column;
		max-width: 1040px;
		margin: 0 auto;
		padding: 0 24px 36px;
	}

	.ebb-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 20px 0 14px;
	}

	.brand-cluster {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.brand-home-btn {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		padding: 0;
	}

	.brand-mark {
		width: 30px;
		height: 30px;
		border-radius: 9px;
		background: var(--ink-primary);
		color: var(--bg-canvas);
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.brand-name {
		font-family: var(--font-serif);
		font-size: 1.45rem;
		font-weight: 500;
		letter-spacing: -0.02em;
		line-height: 1;
		color: var(--ink-primary);
	}

	.workspace-switcher {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		padding: 3px;
		margin-left: 4px;
		border-radius: 999px;
		background: var(--bg-recessed);
		border: 1px solid var(--border-hairline);
		max-width: 340px;
		overflow-x: auto;
	}

	.ws-pill {
		padding: 4px 11px;
		border-radius: 999px;
		font-size: 0.8rem;
		font-weight: 500;
		color: var(--ink-muted);
		white-space: nowrap;
		transition:
			background-color 150ms var(--ease-calm),
			color 150ms var(--ease-calm),
			box-shadow 150ms var(--ease-calm);
	}

	.ws-pill:hover {
		color: var(--ink-primary);
	}

	.ws-pill.active {
		background: var(--bg-surface);
		color: var(--ink-primary);
		box-shadow: 0 1px 2px rgba(24, 30, 33, 0.08);
	}

	.brand-date {
		font-size: 0.82rem;
		color: var(--ink-muted);
		padding-left: 10px;
		border-left: 1px solid var(--border-hairline);
	}

	.header-nav {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.nav-btn {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		padding: 6px 11px;
		border-radius: var(--radius-sm);
		font-size: 0.84rem;
		font-weight: 500;
		color: var(--ink-secondary);
		transition:
			background-color 140ms var(--ease-calm),
			color 140ms var(--ease-calm);
	}

	.nav-btn:hover,
	.nav-btn.nav-active {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.quiet-count {
		font-family: var(--font-mono);
		font-size: 0.72rem;
		color: var(--ink-muted);
		background: var(--bg-recessed);
		padding: 1px 6px;
		border-radius: 999px;
	}

	.nav-icon-btn {
		width: 32px;
		height: 32px;
		border-radius: var(--radius-sm);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--ink-muted);
		transition:
			background-color 140ms var(--ease-calm),
			color 140ms var(--ease-calm);
	}

	.nav-icon-btn:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.reconnect-pill {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 5px 10px;
		border-radius: 999px;
		font-size: 0.77rem;
		font-weight: 500;
		background: var(--anchor-surface);
		border: 1px solid var(--anchor-border);
		color: var(--anchor-ink);
		transition: opacity 140ms ease;
	}

	.reconnect-pill:hover {
		opacity: 0.88;
	}

	.pinned-capture {
		position: sticky;
		top: 0;
		z-index: 25;
		padding: 8px 0 22px;
		background: linear-gradient(
			to bottom,
			var(--bg-canvas) 0%,
			var(--bg-canvas) 78%,
			transparent 100%
		);
	}

	.ebb-main {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 24px;
	}

	.ebb-toast {
		position: fixed;
		bottom: 22px;
		left: 50%;
		transform: translateX(-50%);
		z-index: 100;
		padding: 8px 16px;
		border-radius: 999px;
		background: var(--ink-primary);
		color: var(--bg-canvas);
		font-size: 0.82rem;
		font-weight: 500;
		box-shadow: var(--shadow-modal);
		animation: riseIn 160ms var(--ease-calm);
		pointer-events: none;
	}

	@media (max-width: 640px) {
		.ebb-shell {
			padding: 0 14px 28px;
		}

		.brand-date {
			display: none;
		}

		.nav-btn span:not(.quiet-count) {
			display: none;
		}
	}
</style>
