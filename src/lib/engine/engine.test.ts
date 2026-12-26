import { describe, expect, it } from 'vitest';
import type { Item, Project, UserSettings } from '../types';
import { parseCaptureInput } from './parser';
import {
	applyFreshSlate,
	getDecayStage,
	getUpcomingAnchors,
	shouldTriggerFreshSlate,
	sweepCompost
} from './decay';
import {
	getActiveSlots,
	isThinItem,
	needsShaping,
	pickOneFromPile,
	promoteToSlot
} from './slots';
import { editorJsonToMarkdown, markdownToEditorHtml } from './markdown';
import { buildReceiptData, formatReceiptMarkdown } from './receipts';
import { normalizeState, createSeedState } from './storage';
import { readStateFromFile, writeStateToFile, type FileHandleLike } from './persistence';

const NOW = new Date('2026-12-26T12:00:00.000Z');

function makeItem(overrides: Partial<Item> = {}): Item {
	return {
		id: 'item-1',
		workspaceId: 'work',
		projectId: null,
		text: 'Test task',
		kind: 'soft',
		status: 'pile',
		activeSlot: null,
		breadcrumb: null,
		notes: null,
		energy: null,
		contextCue: null,
		includeInReceipt: false,
		deadlineAt: null,
		createdAt: NOW.toISOString(),
		lastTouchedAt: NOW.toISOString(),
		completedAt: null,
		compostedAt: null,
		bounceCount: 0,
		...overrides
	};
}

const DEFAULT_SETTINGS: UserSettings = {
	decayDays: 10,
	amnesiaDays: 7,
	receiptCadence: 'weekly',
	lastActiveSessionAt: NOW.toISOString()
};

describe('Smart Capture Parser', () => {
	it('parses optional shorthand without polluting display text', () => {
		const res = parseCaptureInput('Clean up build cache !low @work ~"at desk"', NOW);
		expect(res.cleanText).toBe('Clean up build cache');
		expect(res.energy).toBe('low');
		expect(res.includeInReceipt).toBe(true);
		expect(res.contextCue).toBe('at desk');
		expect(res.detectedAnchor).toBeNull();
	});

	it('detects natural-language concrete deadlines for Smart Anchor confirmation', () => {
		const res = parseCaptureInput('Submit Q3 forecast Friday 5pm', NOW);
		expect(res.cleanText).toBe('Submit Q3 forecast Friday 5pm');
		expect(res.detectedAnchor).not.toBeNull();
		const deadline = new Date(res.detectedAnchor!.deadlineAt);
		expect(deadline.getDay()).toBe(5); // Friday
		expect(deadline.getHours()).toBe(17);
	});

	it('detects relative durations like "in 2 hours"', () => {
		const res = parseCaptureInput('Call pharmacy in 2 hours', NOW);
		expect(res.detectedAnchor).not.toBeNull();
		const diffMs = new Date(res.detectedAnchor!.deadlineAt).getTime() - NOW.getTime();
		expect(diffMs).toBe(2 * 3600000);
	});
});

describe('Decay, Compost, & Guilt-Free Recovery', () => {
	it('progresses soft items through legible tide stages (fresh -> settling -> drifting -> ebbing)', () => {
		const age = (days: number) =>
			makeItem({ lastTouchedAt: new Date(NOW.getTime() - days * 86400000).toISOString() });

		expect(getDecayStage(age(1), DEFAULT_SETTINGS, NOW)).toBe('fresh');
		expect(getDecayStage(age(4.5), DEFAULT_SETTINGS, NOW)).toBe('settling');
		expect(getDecayStage(age(7), DEFAULT_SETTINGS, NOW)).toBe('drifting');
		expect(getDecayStage(age(9.2), DEFAULT_SETTINGS, NOW)).toBe('ebbing');
	});

	it('never ages Hard Anchors out of fresh stage', () => {
		const anchor = makeItem({
			kind: 'anchor',
			deadlineAt: new Date(NOW.getTime() + 12 * 3600000).toISOString(),
			lastTouchedAt: new Date(NOW.getTime() - 9 * 86400000).toISOString()
		});
		expect(getDecayStage(anchor, DEFAULT_SETTINGS, NOW)).toBe('fresh');
	});

	it('silently composts soft Pile items past decayDays while preserving anchors', () => {
		const oldSoft = makeItem({
			id: 'old-soft',
			lastTouchedAt: new Date(NOW.getTime() - 11 * 86400000).toISOString()
		});
		const oldAnchor = makeItem({
			id: 'old-anchor',
			kind: 'anchor',
			deadlineAt: new Date(NOW.getTime() + 10 * 3600000).toISOString(),
			lastTouchedAt: new Date(NOW.getTime() - 12 * 86400000).toISOString()
		});
		const { items, newlyCompostedCount } = sweepCompost(
			[oldSoft, oldAnchor],
			DEFAULT_SETTINGS,
			NOW
		);
		expect(newlyCompostedCount).toBe(1);
		expect(items.find((i) => i.id === 'old-soft')?.status).toBe('composted');
		expect(items.find((i) => i.id === 'old-anchor')?.status).toBe('pile');
	});

	it('triggers Fresh Slate after amnesiaDays and sweeps soft items while keeping anchors', () => {
		const settings: UserSettings = {
			...DEFAULT_SETTINGS,
			lastActiveSessionAt: new Date(NOW.getTime() - 9 * 86400000).toISOString()
		};
		const items = [
			makeItem({ id: 'a', status: 'active', activeSlot: 1 }),
			makeItem({ id: 'b', status: 'pile' }),
			makeItem({
				id: 'c',
				kind: 'anchor',
				status: 'pile',
				deadlineAt: new Date(NOW.getTime() + 24 * 3600000).toISOString()
			})
		];

		expect(shouldTriggerFreshSlate(settings, items, NOW)).toBe(true);
		const { items: swept, sweptCount } = applyFreshSlate(items, NOW);
		expect(sweptCount).toBe(2);
		expect(swept.find((i) => i.id === 'a')?.status).toBe('composted');
		expect(swept.find((i) => i.id === 'a')?.activeSlot).toBeNull();
		expect(swept.find((i) => i.id === 'c')?.status).toBe('pile');
	});

	it('surfaces only anchors due within 48 hours in Today Hard Anchors strip', () => {
		const soon = makeItem({
			id: 'soon',
			kind: 'anchor',
			deadlineAt: new Date(NOW.getTime() + 20 * 3600000).toISOString()
		});
		const far = makeItem({
			id: 'far',
			kind: 'anchor',
			deadlineAt: new Date(NOW.getTime() + 96 * 3600000).toISOString()
		});
		const upcoming = getUpcomingAnchors([soon, far], NOW);
		expect(upcoming.map((i) => i.id)).toEqual(['soon']);
	});
});

describe('Active 3 Spatial Constancy & Just Hand Me One', () => {
	it('keeps Slot 2 and Slot 3 locked when Slot 1 clears', () => {
		const items = [
			makeItem({ id: 's1', status: 'done', activeSlot: null }),
			makeItem({ id: 's2', status: 'active', activeSlot: 2 }),
			makeItem({ id: 's3', status: 'active', activeSlot: 3 })
		];
		const slots = getActiveSlots(items);
		expect(slots[0]).toBeNull();
		expect(slots[1]?.id).toBe('s2');
		expect(slots[2]?.id).toBe('s3');
	});

	it('swaps an occupied slot back to Pile and increments its bounceCount', () => {
		const items = [
			makeItem({ id: 's1', status: 'active', activeSlot: 1, bounceCount: 0 }),
			makeItem({ id: 'incoming', status: 'pile', activeSlot: null })
		];
		const next = promoteToSlot(items, 'incoming', 1, NOW);
		expect(next.find((i) => i.id === 'incoming')?.activeSlot).toBe(1);
		const bumped = next.find((i) => i.id === 's1');
		expect(bumped?.status).toBe('pile');
		expect(bumped?.activeSlot).toBeNull();
		expect(bumped?.bounceCount).toBe(1);
	});

	it('filters Low Battery items in Just Hand Me One mode', () => {
		const items = [
			makeItem({ id: 'focus-item', energy: 'focus' }),
			makeItem({ id: 'low-item', energy: 'low' })
		];
		const pick = pickOneFromPile(
			items,
			DEFAULT_SETTINGS,
			{ lowBatteryOnly: true, passedIds: [] },
			NOW
		);
		expect(pick.item?.id).toBe('low-item');
		expect(pick.poolCount).toBe(1);
	});
});

describe('Portable Inline Markdown Serialization', () => {
	it('converts GFM task checkboxes to TipTap taskList HTML', () => {
		const html = markdownToEditorHtml('- [ ] Open task\n- [x] Done task');
		expect(html).toContain('data-type="taskList"');
		expect(html).toContain('data-type="taskItem" data-checked="false"');
		expect(html).toContain('data-type="taskItem" data-checked="true"');
	});

	it('serializes TipTap ProseMirror JSON back to clean CommonMark/GFM', () => {
		const md = editorJsonToMarkdown({
			type: 'doc',
			content: [
				{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Plan' }] },
				{
					type: 'paragraph',
					content: [
						{ type: 'text', text: 'Read ' },
						{
							type: 'text',
							text: 'docs',
							marks: [{ type: 'link', attrs: { href: 'https://example.com' } }]
						},
						{ type: 'text', text: ' and ' },
						{ type: 'text', text: 'ship', marks: [{ type: 'bold' }] }
					]
				},
				{
					type: 'taskList',
					content: [
						{
							type: 'taskItem',
							attrs: { checked: true },
							content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Draft' }] }]
						},
						{
							type: 'taskItem',
							attrs: { checked: false },
							content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Review' }] }]
						}
					]
				}
			]
		});

		expect(md).toBe(
			'## Plan\n\nRead [docs](https://example.com) and **ship**\n\n- [x] Draft\n- [ ] Review'
		);
	});
});

describe('Zero-Overhead Status Receipts', () => {
	it('pulls completed work and parked breadcrumbs while excluding private notes', () => {
		const items = [
			makeItem({
				id: 'done-1',
				text: 'Shipped caching layer',
				status: 'done',
				completedAt: new Date(NOW.getTime() - 2 * 86400000).toISOString(),
				breadcrumb: 'Reduced p95 by 35%',
				notes: 'PRIVATE SCRATCHPAD SECRET'
			}),
			makeItem({
				id: 'parked-1',
				text: 'Finalize schema migration',
				status: 'active',
				activeSlot: 1,
				breadcrumb: 'Waiting on Alex review',
				notes: 'MORE PRIVATE NOTES'
			})
		];

		const data = buildReceiptData(items, 'weekly', NOW);
		const md = formatReceiptMarkdown(data, new Set(['done-1', 'parked-1']), '- No blockers');

		expect(md).toContain('Shipped caching layer');
		expect(md).toContain('Waiting on Alex review');
		expect(md).toContain('- No blockers');
		expect(md).not.toContain('PRIVATE SCRATCHPAD SECRET');
		expect(md).not.toContain('MORE PRIVATE NOTES');
	});
});

describe('Multi-Workspace Isolation & Migration', () => {
	it('keeps Active 3 slot swaps isolated per workspace', () => {
		const items = [
			makeItem({ id: 'work-s1', workspaceId: 'work', status: 'active', activeSlot: 1 }),
			makeItem({ id: 'personal-s1', workspaceId: 'personal', status: 'active', activeSlot: 1 }),
			makeItem({ id: 'work-incoming', workspaceId: 'work', status: 'pile', activeSlot: null })
		];

		const next = promoteToSlot(items, 'work-incoming', 1, NOW);
		expect(next.find((i) => i.id === 'work-incoming')?.activeSlot).toBe(1);
		expect(next.find((i) => i.id === 'work-s1')?.status).toBe('pile');
		// Personal workspace Slot 1 must remain completely untouched
		expect(next.find((i) => i.id === 'personal-s1')?.status).toBe('active');
		expect(next.find((i) => i.id === 'personal-s1')?.activeSlot).toBe(1);
	});

	it('sweeps Fresh Slate only for the active workspace without touching others', () => {
		const items = [
			makeItem({ id: 'w1', workspaceId: 'work', status: 'active', activeSlot: 1 }),
			makeItem({ id: 'p1', workspaceId: 'personal', status: 'active', activeSlot: 1 })
		];

		const { items: swept, sweptCount } = applyFreshSlate(items, NOW, 'work');
		expect(sweptCount).toBe(1);
		expect(swept.find((i) => i.id === 'w1')?.status).toBe('composted');
		expect(swept.find((i) => i.id === 'p1')?.status).toBe('active');
		expect(swept.find((i) => i.id === 'p1')?.activeSlot).toBe(1);
	});

	it('migrates legacy v1 single-workspace state into separate Work and Personal workspaces', () => {
		const legacy = {
			version: 1,
			items: [
				{
					...makeItem({ id: 'w-item', includeInReceipt: true }),
					workspaceId: undefined
				},
				{
					...makeItem({ id: 'p-item', includeInReceipt: false }),
					workspaceId: undefined
				}
			],
			settings: DEFAULT_SETTINGS,
			receiptScratchpad: '- Waiting on review'
		};

		const migrated = normalizeState(legacy, NOW);
		expect(migrated.workspaces.map((w) => w.id)).toEqual(['work', 'personal']);
		expect(migrated.items.find((i) => i.id === 'w-item')?.workspaceId).toBe('work');
		expect(migrated.items.find((i) => i.id === 'p-item')?.workspaceId).toBe('personal');
		expect(migrated.workspaces.find((w) => w.id === 'work')?.receiptScratchpad).toBe(
			'- Waiting on review'
		);
	});
});

describe('Needs Shaping (Incremental Refinement)', () => {
	it('identifies bare quick-captures that have bounced or aged without details', () => {
		const freshThin = makeItem({ id: 'fresh-thin', bounceCount: 0 });
		const bouncedThin = makeItem({ id: 'bounced-thin', bounceCount: 2 });
		const shapedBounced = makeItem({
			id: 'shaped',
			bounceCount: 3,
			breadcrumb: 'Start by checking staging logs'
		});
		const agingThin = makeItem({
			id: 'aging-thin',
			lastTouchedAt: new Date(NOW.getTime() - 5 * 86400000).toISOString()
		});

		expect(isThinItem(freshThin)).toBe(true);
		expect(isThinItem(shapedBounced)).toBe(false);
		expect(needsShaping(freshThin, DEFAULT_SETTINGS, NOW)).toBe(false);
		expect(needsShaping(bouncedThin, DEFAULT_SETTINGS, NOW)).toBe(true);
		expect(needsShaping(shapedBounced, DEFAULT_SETTINGS, NOW)).toBe(false);
		expect(needsShaping(agingThin, DEFAULT_SETTINGS, NOW)).toBe(true);
	});

	it('prioritizes highest-friction bare captures first in shape mode', () => {
		const items = [
			makeItem({ id: 'has-notes', notes: 'Already fleshed out', bounceCount: 4 }),
			makeItem({ id: 'fresh-bare', bounceCount: 0 }),
			makeItem({ id: 'bounced-bare', bounceCount: 3 })
		];

		const pick = pickOneFromPile(
			items,
			DEFAULT_SETTINGS,
			{ mode: 'shape', passedIds: [] },
			NOW
		);
		expect(pick.poolCount).toBe(2);
		expect(pick.item?.id).toBe('bounced-bare');
	});
});

describe('Projects & Automatic Receipt Reporting', () => {
	it('automatically includes active projects in receipts even with No progress, alongside blockers', () => {
		const projects: Project[] = [
			{
				id: 'p-active',
				workspaceId: 'work',
				name: 'Local-First Sync',
				status: 'active',
				blockers: '- Waiting on security review',
				notes: 'PRIVATE PROJECT NOTES',
				includeInReceipt: true,
				createdAt: NOW.toISOString(),
				updatedAt: NOW.toISOString()
			},
			{
				id: 'p-stalled',
				workspaceId: 'work',
				name: 'Observability Refresh',
				status: 'active',
				blockers: '- Blocked on cluster quota',
				notes: null,
				includeInReceipt: true,
				createdAt: NOW.toISOString(),
				updatedAt: NOW.toISOString()
			},
			{
				id: 'p-paused',
				workspaceId: 'work',
				name: 'Archived Exploration',
				status: 'paused',
				blockers: '',
				notes: null,
				includeInReceipt: true,
				createdAt: NOW.toISOString(),
				updatedAt: NOW.toISOString()
			}
		];

		const items = [
			makeItem({
				id: 'i-done',
				projectId: 'p-active',
				text: 'Shipped local encryption prototype',
				status: 'done',
				completedAt: new Date(NOW.getTime() - 86400000).toISOString()
			})
		];

		const data = buildReceiptData(items, 'weekly', NOW, projects);
		expect(data.projectEntries.map((e) => e.project.id)).toEqual(['p-active', 'p-stalled']);
		expect(data.projectEntries[0].hasProgress).toBe(true);
		expect(data.projectEntries[1].hasProgress).toBe(false);

		const md = formatReceiptMarkdown(
			data,
			new Set(['i-done']),
			'',
			new Set(['p-active', 'p-stalled'])
		);

		expect(md).toContain('**Local-First Sync**');
		expect(md).toContain('Completed: Shipped local encryption prototype');
		expect(md).toContain('**Blocked by:** Waiting on security review');
		expect(md).toContain('**Observability Refresh**');
		expect(md).toContain('- No progress');
		expect(md).toContain('**Blocked by:** Blocked on cluster quota');
		expect(md).not.toContain('Archived Exploration');
		expect(md).not.toContain('PRIVATE PROJECT NOTES');
	});
});

describe('Local File Auto-Sync Persistence', () => {
	it('writes and reads back complete Ebb state cleanly via a FileHandleLike adapter', async () => {
		let storedContent = '';
		const mockHandle: FileHandleLike = {
			name: 'ebb-data.json',
			async createWritable() {
				return {
					async write(data: string) {
						storedContent = data;
					},
					async close() {}
				};
			},
			async getFile() {
				return {
					async text() {
						return storedContent;
					}
				} as File;
			}
		};

		const seed = createSeedState(NOW);
		await writeStateToFile(mockHandle, seed);
		expect(storedContent).toContain('"version": 3');

		const restored = await readStateFromFile(mockHandle, NOW);
		expect(restored).not.toBeNull();
		expect(restored?.workspaces.length).toBe(seed.workspaces.length);
		expect(restored?.projects.length).toBe(seed.projects.length);
		expect(restored?.items.length).toBe(seed.items.length);
	});
});




