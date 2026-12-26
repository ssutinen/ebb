<script lang="ts">
	import {
		Search,
		CornerDownLeft,
		Anchor,
		Sparkles,
		RotateCcw,
		FileText,
		ArrowUpRight,
		X
	} from '@lucide/svelte';
	import { ebb } from '../state/ebb.svelte';
	import { parseCaptureInput } from '../engine/parser';

	let inputEl: HTMLInputElement | null = $state(null);
	let rawText = $state('');
	let searchMode = $state(false);
	let anchorDismissedForPhrase = $state<string | null>(null);
	let isFocused = $state(false);

	const parsed = $derived(parseCaptureInput(rawText, ebb.now));

	const isExplicitSearch = $derived(searchMode || rawText.trimStart().startsWith('?'));
	const searchQuery = $derived(
		rawText.trimStart().startsWith('?') ? rawText.trimStart().slice(1).trim() : rawText.trim()
	);

	const searchResults = $derived(
		isExplicitSearch && searchQuery.length > 0 ? ebb.searchItems(searchQuery).slice(0, 8) : []
	);

	// Also quietly surface matching composted items when typing 3+ chars in capture mode for instant rescue
	const quickCompostMatches = $derived(
		!isExplicitSearch && rawText.trim().length >= 3
			? ebb
					.searchItems(rawText.trim())
					.filter((i) => i.status === 'composted')
					.slice(0, 3)
			: []
	);

	const showAnchorChip = $derived(
		!isExplicitSearch &&
			parsed.detectedAnchor !== null &&
			parsed.detectedAnchor.matchedPhrase !== anchorDismissedForPhrase
	);

	export function focusCapture(asSearch = false) {
		searchMode = asSearch;
		inputEl?.focus();
		inputEl?.select();
	}

	function resetInput() {
		rawText = '';
		anchorDismissedForPhrase = null;
	}

	function submitAs(kind: 'soft' | 'anchor') {
		if (!parsed.cleanText) return;
		const useAnchor = kind === 'anchor' && parsed.detectedAnchor !== null;
		ebb.captureItem({
			text: parsed.cleanText,
			kind: useAnchor ? 'anchor' : 'soft',
			deadlineAt: useAnchor ? (parsed.detectedAnchor?.deadlineAt ?? null) : null,
			energy: parsed.energy,
			contextCue: parsed.contextCue,
			includeInReceipt: parsed.includeInReceipt
		});
		resetInput();
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			if (rawText) {
				resetInput();
			} else if (searchMode) {
				searchMode = false;
			} else {
				inputEl?.blur();
			}
			return;
		}

		if (isExplicitSearch) {
			if (e.key === 'Enter' && searchResults.length > 0) {
				e.preventDefault();
				const top = searchResults[0];
				if (top.status === 'composted') {
					ebb.rescueItem(top.id);
				} else {
					ebb.openNotes(top.id);
				}
				resetInput();
				searchMode = false;
			}
			return;
		}

		if (e.key === 'Enter') {
			e.preventDefault();
			// Spec rule: Default stays `soft` unless confirmed to prevent accidental fake deadlines.
			// Shift+Enter confirms Hard Anchor when a deadline chip is visible.
			if (e.shiftKey && showAnchorChip) {
				submitAs('anchor');
			} else {
				submitAs('soft');
			}
		}
	}

	function dismissAnchorChip() {
		if (parsed.detectedAnchor) {
			anchorDismissedForPhrase = parsed.detectedAnchor.matchedPhrase;
		}
		inputEl?.focus();
	}

	function statusLabel(status: string): string {
		if (status === 'active') return 'Active';
		if (status === 'pile') return 'Pile';
		if (status === 'composted') return 'Composted';
		return 'Done';
	}
</script>

<section class="capture-wrap" aria-label="Capture and search">
	<div class={['capture-shell', isFocused && 'focused', isExplicitSearch && 'search-active']}>
		<button
			type="button"
			id="capture-mode-toggle"
			class={['mode-btn', isExplicitSearch && 'active']}
			title={isExplicitSearch ? 'Switch to capture mode' : 'Search all items & compost (?)'}
			aria-label={isExplicitSearch ? 'Switch to capture mode' : 'Search all items and compost'}
			onclick={() => {
				searchMode = !searchMode;
				inputEl?.focus();
			}}
		>
			{#if isExplicitSearch}
				<Search size={16} />
			{:else}
				<Sparkles size={16} />
			{/if}
		</button>

		<input
			bind:this={inputEl}
			id="ebb-capture-input"
			type="text"
			class="capture-input"
			bind:value={rawText}
			placeholder={isExplicitSearch
				? `Search ${ebb.activeWorkspace.name} items, notes, or compost…`
				: `Drop a thought into ${ebb.activeWorkspace.name}…`}
			autocomplete="off"
			spellcheck="true"
			onfocus={() => (isFocused = true)}
			onblur={() => {
				// Delay blur slightly so button clicks inside popovers register cleanly
				setTimeout(() => {
					isFocused = false;
				}, 180);
			}}
			onkeydown={handleKeydown}
		/>

		<div class="capture-right">
			{#if rawText.length > 0}
				<button
					type="button"
					class="clear-btn"
					aria-label="Clear input"
					onclick={() => {
						resetInput();
						inputEl?.focus();
					}}
				>
					<X size={14} />
				</button>
			{/if}

			{#if !isExplicitSearch && parsed.cleanText.length > 0}
				<button
					type="button"
					id="capture-submit-btn"
					class="submit-pill"
					onclick={() => submitAs('soft')}
				>
					<span>Drop</span>
					<CornerDownLeft size={13} />
				</button>
			{:else if !isFocused}
				<span class="kbd-hint" title="Press / or Cmd+K to focus">/</span>
			{/if}
		</div>
	</div>

	<!-- Optional live shorthand feedback (only shown when user voluntarily types shorthand) -->
	{#if !isExplicitSearch && (parsed.energy || parsed.includeInReceipt || parsed.contextCue)}
		<div class="shorthand-strip" aria-live="polite">
			{#if parsed.energy === 'low'}
				<span class="chip chip-low">Low Battery</span>
			{:else if parsed.energy === 'focus'}
				<span class="chip chip-focus">Focus</span>
			{/if}
			{#if parsed.includeInReceipt}
				<span class="chip chip-neutral">Include in receipt</span>
			{/if}
			{#if parsed.contextCue}
				<span class="chip chip-neutral">{parsed.contextCue}</span>
			{/if}
		</div>
	{/if}

	<!-- Smart Anchor Detection chip (Default remains soft unless explicitly confirmed) -->
	{#if showAnchorChip && parsed.detectedAnchor}
		<div class="anchor-detect-bar" role="region" aria-label="Smart Anchor detection">
			<div class="anchor-detect-label">
				<Anchor size={14} />
				<span>
					Hard deadline <strong>{parsed.detectedAnchor.displayLabel}</strong>?
				</span>
			</div>
			<div class="anchor-detect-actions">
				<button
					type="button"
					id="confirm-hard-anchor-btn"
					class="anchor-yes-btn"
					onmousedown={(e) => e.preventDefault()}
					onclick={() => submitAs('anchor')}
				>
					Yes · Anchor
				</button>
				<button
					type="button"
					id="dismiss-hard-anchor-btn"
					class="anchor-no-btn"
					onmousedown={(e) => e.preventDefault()}
					onclick={dismissAnchorChip}
				>
					No, just a note
				</button>
			</div>
		</div>
	{/if}

	<!-- Instant Rescue hint for matching Composted items while capturing -->
	{#if quickCompostMatches.length > 0 && isFocused}
		<div class="search-panel" role="listbox" aria-label="Composted matches">
			<div class="search-panel-head">Found in Compost — rescue instead?</div>
			{#each quickCompostMatches as item (item.id)}
				<div class="search-row">
					<div class="search-row-main">
						<span class="search-title">{item.text}</span>
						{#if item.notes}
							<span class="search-note-dot" title="Has notes"><FileText size={12} /></span>
						{/if}
					</div>
					<div class="search-row-actions">
						<button
							type="button"
							class="row-action-btn"
							onmousedown={(e) => e.preventDefault()}
							onclick={() => {
								ebb.rescueItem(item.id, false);
								resetInput();
							}}
						>
							<RotateCcw size={13} />
							<span>Rescue</span>
						</button>
						<button
							type="button"
							class="row-action-btn primary"
							onmousedown={(e) => e.preventDefault()}
							onclick={() => {
								ebb.rescueItem(item.id, true);
								resetInput();
							}}
						>
							<ArrowUpRight size={13} />
							<span>Active</span>
						</button>
					</div>
				</div>
			{/each}
		</div>
	{/if}

	<!-- Full Search Results across Active, Pile, Done, and Composted (including notes) -->
	{#if isExplicitSearch && searchQuery.length > 0}
		<div class="search-panel" role="listbox" aria-label="Search results">
			{#if searchResults.length === 0}
				<div class="search-empty">Nothing matches "{searchQuery}" across your workspace or compost.</div>
			{:else}
				<div class="search-panel-head">
					{searchResults.length} {searchResults.length === 1 ? 'match' : 'matches'} across workspace &amp; compost
				</div>
				{#each searchResults as item (item.id)}
					<div class="search-row">
						<button
							type="button"
							class="search-row-main clickable"
							onmousedown={(e) => e.preventDefault()}
							onclick={() => {
								ebb.openNotes(item.id);
								searchMode = false;
								resetInput();
							}}
						>
							<span class="status-tag status-{item.status}">{statusLabel(item.status)}</span>
							<span class="search-title">{item.text}</span>
							{#if item.notes}
								<span class="search-note-dot" title="Contains notes"><FileText size={12} /></span>
							{/if}
						</button>

						<div class="search-row-actions">
							{#if item.status === 'composted'}
								<button
									type="button"
									class="row-action-btn primary"
									onmousedown={(e) => e.preventDefault()}
									onclick={() => {
										ebb.rescueItem(item.id, false);
										searchMode = false;
										resetInput();
									}}
								>
									<RotateCcw size={13} />
									<span>Rescue</span>
								</button>
							{:else if item.status === 'pile'}
								<button
									type="button"
									class="row-action-btn"
									onmousedown={(e) => e.preventDefault()}
									onclick={() => {
										ebb.requestPromoteToActive(item.id);
										searchMode = false;
										resetInput();
									}}
								>
									<ArrowUpRight size={13} />
									<span>Active</span>
								</button>
							{/if}
						</div>
					</div>
				{/each}
			{/if}
		</div>
	{/if}
</section>

<style>
	.capture-wrap {
		position: relative;
		width: 100%;
		max-width: 720px;
		margin: 0 auto;
	}

	.capture-shell {
		display: flex;
		align-items: center;
		gap: 8px;
		background: var(--bg-surface);
		border: 1px solid var(--border-hairline);
		border-radius: var(--radius-lg);
		padding: 7px 10px 7px 8px;
		box-shadow: var(--shadow-card);
		transition:
			border-color 180ms var(--ease-calm),
			box-shadow 180ms var(--ease-calm),
			background-color 180ms var(--ease-calm);
	}

	.capture-shell.focused {
		border-color: var(--accent);
		box-shadow:
			0 0 0 3px var(--accent-ring),
			var(--shadow-card-hover);
	}

	.capture-shell.search-active {
		background: var(--bg-surface);
	}

	.mode-btn {
		width: 34px;
		height: 34px;
		border-radius: var(--radius-md);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--ink-muted);
		flex-shrink: 0;
		transition:
			background-color 140ms var(--ease-calm),
			color 140ms var(--ease-calm);
	}

	.mode-btn:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.mode-btn.active {
		background: var(--accent-tint);
		color: var(--accent);
	}

	.capture-input {
		flex: 1;
		border: none;
		background: transparent;
		font-size: 0.98rem;
		line-height: 1.4;
		color: var(--ink-primary);
		outline: none;
		padding: 4px 2px;
		min-width: 0;
	}

	.capture-input::placeholder {
		color: var(--ink-muted);
	}

	.capture-right {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-shrink: 0;
	}

	.clear-btn {
		width: 26px;
		height: 26px;
		border-radius: 50%;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--ink-muted);
	}

	.clear-btn:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.submit-pill {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 5px 11px;
		border-radius: var(--radius-sm);
		font-size: 0.82rem;
		font-weight: 500;
		background: var(--accent);
		color: #f9faf9;
		transition: background-color 140ms var(--ease-calm);
	}

	:global([data-theme='dark']) .submit-pill {
		color: #10171a;
	}

	.submit-pill:hover {
		background: var(--accent-hover);
	}

	.shorthand-strip {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-top: 8px;
		padding-left: 8px;
		animation: fadeIn 140ms var(--ease-calm);
	}

	.anchor-detect-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 8px;
		padding: 8px 12px;
		border-radius: var(--radius-md);
		background: var(--anchor-surface);
		border: 1px solid var(--anchor-border);
		font-size: 0.84rem;
		animation: riseIn 160ms var(--ease-calm);
	}

	.anchor-detect-label {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		color: var(--anchor-ink);
	}

	.anchor-detect-actions {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.anchor-yes-btn {
		padding: 4px 10px;
		border-radius: var(--radius-sm);
		background: var(--anchor-ink);
		color: #fdfbf8;
		font-size: 0.8rem;
		font-weight: 500;
		transition: opacity 140ms ease;
	}

	:global([data-theme='dark']) .anchor-yes-btn {
		color: #181412;
	}

	.anchor-yes-btn:hover {
		opacity: 0.9;
	}

	.anchor-no-btn {
		padding: 4px 9px;
		border-radius: var(--radius-sm);
		font-size: 0.8rem;
		color: var(--ink-secondary);
	}

	.anchor-no-btn:hover {
		background: var(--bg-recessed);
		color: var(--ink-primary);
	}

	.search-panel {
		position: absolute;
		top: calc(100% + 8px);
		left: 0;
		right: 0;
		z-index: 30;
		background: var(--bg-surface);
		border: 1px solid var(--border-hairline);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-modal);
		overflow: hidden;
		animation: riseIn 150ms var(--ease-calm);
	}

	.search-panel-head {
		padding: 8px 14px;
		font-size: 0.75rem;
		font-weight: 500;
		letter-spacing: 0.02em;
		color: var(--ink-muted);
		border-bottom: 1px solid var(--border-hairline);
		background: var(--bg-canvas);
	}

	.search-empty {
		padding: 18px 16px;
		font-size: 0.88rem;
		color: var(--ink-muted);
		text-align: center;
	}

	.search-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 9px 14px;
		border-bottom: 1px solid var(--border-hairline);
	}

	.search-row:last-child {
		border-bottom: none;
	}

	.search-row:hover {
		background: var(--bg-surface-hover);
	}

	.search-row-main {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
		flex: 1;
		text-align: left;
	}

	.search-row-main.clickable {
		padding: 0;
	}

	.search-title {
		font-size: 0.9rem;
		color: var(--ink-primary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.search-note-dot {
		color: var(--ink-muted);
		display: inline-flex;
		flex-shrink: 0;
	}

	.status-tag {
		font-size: 0.7rem;
		font-weight: 500;
		padding: 2px 7px;
		border-radius: 999px;
		flex-shrink: 0;
	}

	.status-active {
		background: var(--accent-tint);
		color: var(--accent);
	}

	.status-pile {
		background: var(--bg-recessed);
		color: var(--ink-secondary);
	}

	.status-composted {
		background: var(--bg-recessed);
		color: var(--ink-muted);
		font-style: italic;
	}

	.status-done {
		background: var(--sage-pill);
		color: var(--sage-ink);
	}

	.search-row-actions {
		display: flex;
		align-items: center;
		gap: 5px;
		flex-shrink: 0;
	}

	.row-action-btn {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 4px 9px;
		border-radius: var(--radius-sm);
		font-size: 0.78rem;
		font-weight: 500;
		color: var(--ink-secondary);
		background: var(--bg-recessed);
	}

	.row-action-btn:hover {
		color: var(--ink-primary);
		background: var(--bg-recessed-hover);
	}

	.row-action-btn.primary {
		background: var(--accent-tint);
		color: var(--accent);
	}

	.row-action-btn.primary:hover {
		background: var(--accent);
		color: #ffffff;
	}

	:global([data-theme='dark']) .row-action-btn.primary:hover {
		color: #10171a;
	}
</style>
