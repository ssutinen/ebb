# Ebb

> **Local-first, zero-maintenance personal organization web app.**
> Important work surfaces naturally, low-value noise quietly washes away, and inaction is treated as a valid user input rather than a failure state.

Built with **SvelteKit (Svelte 5)**, **TypeScript**, **TipTap** (live inline-rendered Markdown), and Vanilla CSS.

---

## Core Design

- **Separate Workspaces (Work, Personal, & Custom):** Default separation between **Work** and **Personal** (plus custom workspaces in Settings). Each workspace is an isolated tide with its own Hard Anchors, Active 3 slots, Pile, Compost, absence timer, and optional Status Receipts—switchable in one click from the header or via `Alt+1` / `Alt+2`.
- **Zero Upfront Tax (Capture Bar):** Pinned at the top and focusable anywhere with `/` or `Cmd/Ctrl + K`. Press `Enter` to drop plain text into The Pile. Concrete dates/times trigger an optional **Hard deadline?** chip (`soft` remains default unless explicitly confirmed). Strictly optional shorthand (`!low`, `!focus`, `@work`, `~context`).
- **Signal Integrity (Hard Anchors Strip):** Displays only real external deadlines due today or within 48 hours. Hidden completely when empty. No fake due dates, no red overdue counters.
- **Constrained Focus (Active 3):** Three fixed, spatially stable slots (`01`, `02`, `03`). Completing Slot 1 leaves Slot 1 open rather than shifting Slots 2 and 3 upward. Promoting a 4th item prompts a quick swap.
- **Low-Noise Writing (Live Inline-Rendered Markdown):** Every item has a 1-line `breadcrumb` (surfaced on cards and status receipts) and a distraction-free centered `notes` workspace rendered live inline as you type (`#`, `**bold**`, `*italic*`, `- `, `1. `, `[ ] ` informal checkboxes, `` `code` ``, ```` ``` ````, `> `, `[label](url)`, and paste-URL-over-selection)—serialized cleanly to portable CommonMark/GFM.
- **Decay by Default (The Pile & Compost):** Toggleable full-canvas Pile view where untouched soft items stay 100% legible while settling toward the bottom with a subtle tide-gauge pill over `decayDays` (default 10, configurable 7–14) before silently composting. Editing notes refreshes `lastTouchedAt`. Composted items and their notes stay instantly searchable and rescuable in one click.
- **Just Hand Me One & Needs Shaping:** Single-item choice-overload bypass with **Any energy**, **Low Battery**, and **Needs shaping** modes—surfacing bounced or bare quick-captures as calm 2-minute refinement prompts so you can enrich rough ideas over time without spawning duplicate meta-tasks.
- **Lightweight Projects & Blockers:** Track ongoing threads separately from tasks, optionally attach tasks to them, and jot **Things blocking progress** in live inline Markdown. Active projects automatically appear in Status Receipts—even reporting **No progress** alongside blockers when no attached tasks moved.
- **Guilt-Free Recovery (Fresh Slate):** Returning after `amnesiaDays` of inactivity offers to sweep stale soft items cleanly into Compost while keeping real Hard Anchors intact.
- **Zero-Overhead Status Receipts:** Weekly or biweekly digest automatically grouped by active Projects (with `No progress` fallback and blockers) plus unattached completed work and parked breadcrumbs (excluding private item and project notes), with 1-click Copy as Markdown.

- **Local File Auto-Sync & Offline PWA:** Mirrors browser storage (`localStorage` + `IndexedDB` + `navigator.storage.persist()`), installs as an offline-capable PWA with a SvelteKit precaching service worker, and supports binding directly to a real JSON file on disk (via the File System Access API — e.g., inside iCloud Drive, Dropbox, or Syncthing) so browser eviction can never lose your data.

## Development

```bash
npm install
npm run dev
```

## Checks & Tests

```bash
npm run test
npm run check
npm run build
```

## Static Cloudflare Worker Deployment

`wrangler.jsonc` is preconfigured for Cloudflare Workers Static Assets (`./build`):

```bash
npm run build
npx wrangler deploy
```

