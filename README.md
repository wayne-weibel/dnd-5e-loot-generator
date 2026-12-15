# DnD 5e Loot Generator

A browser-based treasure generator for D&D 5e, titled **Loot & Lore** in the UI. Pick a challenge rating, a treasure theme, and whether the loot belongs to an individual or a hoard, and it rolls the coins, magic items, and valuable objects — then hands you a clean, copyable list to paste into session notes.

Everything runs client-side: the app is a static React bundle that loads its item data from JSON at runtime, so there is no backend, database, or API key anywhere in the stack.

## Features

- **Individual or hoard treasure** — coins, quantities, and magic-item rarity odds come from challenge-rating bands (CR 0–4, 5–10, 11–16, 17+). Challenge ratings accept `0`–`30` plus the fractional `1/8`, `1/4`, and `1/2` (or their decimal equivalents), with inline validation.
- **Treasure themes** — filter magic items by `arcana`, `armaments`, `implements`, or `relics`, or leave it on *Any*. Items carrying several themes show up under each of them.
- **Magic items by rarity** — rolls are weighted by rarity and grouped by category (armor, weapons, wands, rings, rods, scrolls, staffs, potions, wondrous items). Rarity runs `common`, `uncommon`, `rare`, `epic`, `legendary`, `artifact`; **`epic` is this project's name for the rarity the DMG calls "very rare"** (see `RARITY_RENAMES` in the extractor).
- **Spell scrolls** — each rolled spell scroll is assigned a random spell of the scroll's level, and the final treasure list names the spell it holds.
- **Coins → themed objects** — optionally replace a percentage of the coin value with gemstones, trade bars, trade goods, or art objects matched to the chosen theme.
- **Coin conversion** — convert a percentage of the remaining gold into platinum, silver, and copper at the standard exchange rates.
- **Copyable output** — a formatted final treasure list (coins, magic items, objects) with a one-click copy button. Hover a magic-item or object name in the final list to see its description.
- **Scrollable preview** — the live preview card stays locked to the controls height and scrolls as one unit when the generated treasure is long.
- **Accessible controls** — labelled inputs, `aria-invalid`/`role="alert"` validation messages, and keyboard-reachable sliders, covered by end-to-end tests.

## Data

All game data ships as static JSON in [`public/`](public) and is fetched at runtime with the bundle's base path, so the app works from a subdirectory (such as a GitHub Pages project site).

| File | Contents |
| --- | --- |
| [`items.json`](public/items.json) | 322 magic items: name, description, attunement, rarity, category, themes, value, and an optional SRD/D&D Beyond link |
| [`items.schema.json`](public/items.schema.json) | JSON Schema for the item list; its `themes` enum drives the theme dropdown |
| [`objects.json`](public/objects.json) | 191 valuable objects across `gemstones`, `trade-bars`, `trade-goods`, and `art-objects` |
| [`objects.schema.json`](public/objects.schema.json) | JSON Schema for the object list |
| [`spells.json`](public/spells.json) | 339 spells: name, level, school, classes, casting time, range, components, duration, concentration, description, and optional higher-level text |
| [`spells.schema.json`](public/spells.schema.json) | JSON Schema for the spell list |

Provenance and methodology live in [`docs/`](docs):

- [`docs/SRD_CC_v5.2.1.pdf`](docs/SRD_CC_v5.2.1.pdf) — the System Reference Document 5.2.1, the source text for item names, descriptions, and rarities. Items are extracted with [`scripts/extract-srd-items.py`](scripts/extract-srd-items.py); the spell chapter (pages 107–175) is extracted with [`scripts/extract-srd-spells.py`](scripts/extract-srd-spells.py).
- [`docs/theme-rubric.md`](docs/theme-rubric.md) — the scoring rule that assigns themes, derived from the DMG 2024 Treasure Themes. Implemented in [`scripts/classify-themes.py`](scripts/classify-themes.py), which is authoritative if the docs and code disagree. [`docs/theme-reference.json`](docs/theme-reference.json) holds the DMG Random Magic Items tables the rubric was calibrated against.
- [`docs/spell-scroll-costs.md`](docs/spell-scroll-costs.md) — scribe costs and purchase prices used to value extracted spell scrolls.

## Getting started

Requires Node 22 (see [`.nvmrc`](.nvmrc)).

```bash
npm install
npm run dev
```

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server with hot reload, opening a browser |
| `npm run build` | Production build into `dist/` |
| `npm start` | Build, then serve the production bundle with `vite preview` |
| `npm run lint` | ESLint over the whole repo |
| `npm run typecheck` | `tsc --noEmit` for the app and the unit tests |
| `npm run test:unit` | Vitest unit suite over the service layer |
| `npm run test:unit:watch` | The same unit suite in watch mode |
| `npm run test` | Unit suite, then the Playwright end-to-end suite |
| `npm run test:e2e` | Playwright end-to-end suite (starts the dev server itself) |
| `npm run test:e2e:ui` / `test:e2e:headed` | Same suite in Playwright's UI mode or a visible browser |
| `npm run extract:srd` | Regenerate `public/items.json` from the SRD PDF (needs `pdftotext`/`pdfinfo` from poppler) |
| `npm run extract:srd:spells` | Regenerate `public/spells.json` from the SRD PDF (needs `pdftotext`/`pdfinfo` from poppler) |

## Project layout

```text
src/            React app — App.tsx composes components, hooks, and services
  components/   One function component per file, sharing App.css classes
  hooks/        useLootData (loading) and useTreasureGenerator (rolls)
  services/     Data loading, dice rolls, conversions, and formatting
  data/         Challenge-rating treasure tables
  types.ts      Shared domain types
  constants.ts  Themes, rarities, denominations, and other fixed lookup values
public/         Runtime JSON data, schemas, and the favicon
docs/           SRD PDF plus the theme rubric, reference tables, and scroll costs
scripts/        Python extractors and the theme classifier
tests/e2e/      Playwright specs
tests/unit/     Vitest specs for the service layer
.github/        Workflows and agent customizations
```

## Working with AI agents

[`AGENTS.md`](AGENTS.md) is the canonical instruction file for AI coding agents:
commands, architecture, conventions, domain rules, testing expectations, and CI
constraints. It is linked into the platform discovery paths, so Copilot, OpenCode,
Claude Code, and Codex all read the same source:

- [`CLAUDE.md`](CLAUDE.md) → `AGENTS.md`
- [`.github/copilot-instructions.md`](.github/copilot-instructions.md) → `AGENTS.md`
- OpenCode and Codex read `AGENTS.md` directly.

Edit `AGENTS.md` only; the other two are symlinks.

## Tech stack

React 19 with TypeScript, built by Vite 8 and styled with plain CSS. Linting is ESLint 10 (`typescript-eslint`, React Hooks and Fast Refresh plugins), service-layer logic is covered by Vitest, and browser coverage is Playwright with Chromium.

## Deployment

Every push to `main` runs [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml), which lints, typechecks, builds, and force-pushes the contents of `dist/` to the `gh-pages` branch. GitHub Pages serves that branch at <https://wayne-weibel.github.io/dnd-5e-loot-generator/> (matching `base` in [vite.config.js](vite.config.js)).

One-time setup, in the repository's **Settings → Pages**:

- **Source:** Deploy from a branch
- **Branch:** `gh-pages`, folder `/ (root)`

The workflow creates `gh-pages` on its first run, so enable Pages after that first push. Publishing from a private repository requires a GitHub plan that includes Pages for private repositories.

## Continuous integration

| Workflow | Trigger | What it does |
| --- | --- | --- |
| [pr-checks.yml](.github/workflows/pr-checks.yml) | Every pull request | Runs three parallel gates — `Lint`, `Typecheck`, and `Playwright e2e (chromium)`; `Typecheck` also runs the Vitest unit suite, and Chromium is installed from cache with the Playwright report uploaded when the suite fails |
| [deploy-pages.yml](.github/workflows/deploy-pages.yml) | Push to `main`, manual dispatch | Lints, typechecks, builds, then publishes `dist/` to `gh-pages` |

### Required checks on `main`

`main` is protected: changes land through a pull request, and the pull request cannot merge until **Lint**, **Typecheck**, and **Playwright e2e (chromium)** all pass. The status checks are required but not *strict*, so a pull request does not need to be rebased onto the latest `main` before merging.

Do not add `paths`/`paths-ignore` filters to [pr-checks.yml](.github/workflows/pr-checks.yml): a required check that a filter skips never reports, which leaves the pull request blocked indefinitely. Renaming a job renames its status check and silently un-requires it, so update the protection rule whenever a job name changes.

Branch protection is unavailable on private repositories without a paid plan; this repository is public, so protection and Pages are both free.
