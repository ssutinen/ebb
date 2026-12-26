<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { Editor, Extension, InputRule } from '@tiptap/core';
	import StarterKit from '@tiptap/starter-kit';
	import TaskList from '@tiptap/extension-task-list';
	import TaskItem from '@tiptap/extension-task-item';
	import Link from '@tiptap/extension-link';
	import Placeholder from '@tiptap/extension-placeholder';
	import { editorJsonToMarkdown, markdownToEditorHtml } from '../engine/markdown';

	interface Props {
		value: string;
		placeholder?: string;
		compact?: boolean;
		itemKey?: string;
		onchange: (markdown: string) => void;
	}

	let {
		value,
		placeholder = 'Write freely… type # for headings, **bold**, - lists, [ ] for checkboxes, or paste links',
		compact = false,
		itemKey = 'default',
		onchange
	}: Props = $props();

	let editorEl: HTMLDivElement | null = $state(null);
	let editor: Editor | null = null;
	let lastEmittedMarkdown = '';
	let currentKey = '';

	/**
	 * Live inline Markdown link shortcut: typing [label](https://...) immediately
	 * converts into a clickable inline link and hides the raw Markdown syntax.
	 */
	const MarkdownLinkInputRule = Extension.create({
		name: 'markdownLinkInputRule',
		addInputRules() {
			return [
				new InputRule({
					find: /\[([^\]]+)\]\((https?:\/\/[^\s)]+|www\.[^\s)]+)\)$/,
					handler: ({ state, range, match }) => {
						const label = match[1];
						const rawHref = match[2];
						if (!label || !rawHref) return;
						const href = rawHref.startsWith('http') ? rawHref : `https://${rawHref}`;
						const linkMark = state.schema.marks.link?.create({ href });
						if (!linkMark) return;
						const tr = state.tr;
						tr.replaceWith(range.from, range.to, state.schema.text(label, [linkMark]));
					}
				})
			];
		}
	});

	onMount(() => {
		if (!editorEl) return;
		lastEmittedMarkdown = value;
		currentKey = itemKey;

		editor = new Editor({
			element: editorEl,
			extensions: [
				StarterKit.configure({
					heading: { levels: [1, 2, 3] },
					link: false
				}),
				Link.configure({
					openOnClick: true,
					autolink: true,
					linkOnPaste: true,
					HTMLAttributes: {
						target: '_blank',
						rel: 'noopener noreferrer'
					}
				}),
				TaskList,
				TaskItem.configure({
					nested: true
				}),
				Placeholder.configure({
					placeholder
				}),
				MarkdownLinkInputRule
			],
			content: markdownToEditorHtml(value),
			onUpdate: ({ editor: ed }) => {
				const md = editorJsonToMarkdown(ed.getJSON());
				if (md !== lastEmittedMarkdown) {
					lastEmittedMarkdown = md;
					onchange(md);
				}
			}
		});
	});

	// Sync editor content only when switching to a different item or external reset
	$effect(() => {
		const nextKey = itemKey;
		const nextValue = value;
		if (!editor) return;

		if (nextKey !== currentKey) {
			currentKey = nextKey;
			lastEmittedMarkdown = nextValue;
			editor.commands.setContent(markdownToEditorHtml(nextValue), { emitUpdate: false });
		} else if (nextValue !== lastEmittedMarkdown && !editor.isFocused) {
			lastEmittedMarkdown = nextValue;
			editor.commands.setContent(markdownToEditorHtml(nextValue), { emitUpdate: false });
		}
	});

	onDestroy(() => {
		editor?.destroy();
		editor = null;
	});
</script>

<div class={['ebb-md-editor', compact && 'compact']}>
	<div bind:this={editorEl} class="editor-mount" aria-label="Inline Markdown editor"></div>
</div>

<style>
	.ebb-md-editor {
		width: 100%;
		cursor: text;
	}

	.editor-mount {
		width: 100%;
	}
</style>
