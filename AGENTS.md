# AGENTS.md — DnD 5e Loot Generator (Loot & Lore)

Canonical instructions for AI agents working in this repository. Read this before
exploring; it records the conventions, domain rules, and traps that are otherwise
re-derived every session. `README.md` covers the product for humans; this file
covers how to change it safely.

## What this project is

A **client-only** React 19 + TypeScript treasure generator for D&D 5e, built by
Vite and deployed as a static bundle to GitHub Pages. There is no backend,
database, API key, or server-side rendering. Game data is static JSON in
`public/`, fetched at runtime. Keep it that way unless the user explicitly asks
for a backend.

## Commands

Node 22 is required (`.nvmrc` pins 22.22.1). Use `nvm use` and `npm ci` in a
fresh checkout; `package-lock.json` is committed.

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with HMR (opens a browser) |
| `npm run build` | Production build into `dist/` |
| `npm start` | Build, then serve the production bundle |
| `npm run lint` | ESLint over the whole repo |
| `npm run typecheck` | `tsc --noEmit` for `src` and for `tests/unit` |
| `npm run test:unit` | Vitest service-layer suite (fast, no browser) |
| `npm run test:e2e` | Playwright Chromium suite; starts the dev server itself |
| `npm test` | Unit suite, then e2e |
| `npm run extract:srd` | Regenerate `public/items.json` from the SRD PDF (needs poppler) |

`npm run test:e2e` needs browsers once per machine:
`npx playwright install chromium`.

## Architecture map

| Path | Role |
| --- | --- |
| `src/App.tsx` | Composition shell only: wires hooks and top-level components |
| `src/components/` | One function component per file; props interface co-located |
| `src/hooks/` | React state and effects (`useLootData`, `useTreasureGenerator`) |
| `src/services/` | Pure logic and all runtime `fetch` calls; no React imports |
| `src/data/treasureRules.ts` | Challenge-rating treasure tables |
| `src/types.ts` | Shared domain and view-model types |
| `src/constants.ts` | Themes, rarities, denominations, and fixed lookup values |
| `public/*.json` | Runtime game data plus the schemas that validate it |
| `scripts/` | Python 3 data pipeline (stdlib only) |
| `tests/unit/` | Vitest specs for the service layer |
| `tests/e2e/` | Playwright specs for the browser UI |
| `docs/` | SRD PDF, theme rubric, reference tables, spell-scroll costs |

Data flow: `useLootData` → `services/lootDataLoader` (fetch `items.json`,
`items.schema.json`, `objects.json`) → `services/lootDataService` (parse and
validate) → `useTreasureGenerator` → `services/treasureRoller` /
`lootConverter` / `cleanOutput` / `lootFormatter` → components. Components never
fetch and never see raw JSON.

## Code conventions

- **TypeScript strict** with `noUnusedLocals`, `noUnusedParameters`,
  `verbatimModuleSyntax`, and `allowImportingTsExtensions`. Use `import type`
  for type-only imports and extensionless relative paths (matching the code).
- **Style**: 2-space indent, single quotes, no semicolons in `src/` and
  `tests/unit/`; Playwright specs currently use semicolons — match the file you
  edit. ESLint must stay clean.
- **Doc comments are required on new artifacts**: every new component, hook,
  service, exported function, and Python script gets a file/module header and
  JSDoc/docstring with purpose, `@param`/`@returns`, and thrown errors. Follow
  the existing JSDoc style exactly (see `src/services/*.ts`).
- **Function components + hooks only.** Keep components presentational; put
  state in hooks and logic in services. Follow the Rules of Hooks (see
  `eslint-plugin-react-hooks`).
- **Services stay pure and testable.** Do not read DOM globals or React state
  in `src/services/`; pass data in and return data out.
- **Validate at the data boundary.** Public JSON is `unknown` until parsed;
  follow the existing narrowing in `lootDataService.ts` instead of casting.
  Avoid `any`.
- **Randomness** goes through `Math.random` only. Tests replace it via
  `tests/unit/randomMock.ts` (`mockRandom`, `mockRandomSequence`); never add a
  random seed or clock dependency unprompted.
- **Styling** is plain CSS in `src/App.css` using shared class names. No CSS
  framework, CSS-in-JS, or Tailwind unless requested.
- **No routing.** `react-router` is a leftover dependency; the app is a single
  page. Do not introduce routes.

## Domain rules (do not re-derive)

- **Loot groups** are `individual` and `horde` (code spelling, not "hoard").
- **Challenge ratings** are `0`–`30` plus the fractional `1/8`, `1/4`, `1/2`
  (or `0.125`, `0.25`, `0.5`). CR bands are `0–4`, `5–10`, `11–16`, `17+`, in
  `src/data/treasureRules.ts`. Invalid input uses inline validation
  (`aria-invalid`, `role="alert"`), not alerts.
- **Rarities** are lowercase `common`, `uncommon`, `rare`, `epic`, `legendary`,
  `artifact`. **`epic` is this project's name for the DMG "very rare"**; never
  emit "very rare", "rarity varies", or combined rarity strings in data.
- **Themes** are `arcana`, `armaments`, `implements`, `relics`; an item may have
  several. `ANY_THEME` (`'any'`) is the "match everything" sentinel, not a real
  data theme. The theme dropdown is driven by the `themes` enum in
  `public/items.schema.json`; change the schema and the data together.
- **Coin math** uses GP-equivalent values with integer-cent rounding. `1 PP = 10
  GP`, `1 GP = 10 SP = 100 CP` (`conversionDenominations` in `constants.ts`).
- **Object substitution** (`substituteObjects`) only picks objects whose value is
  strictly less than the remaining target; if none is affordable, it stops and
  leaves the remainder as coins. Preserve that behavior.
- **Item values** come from rarity (`RARITY_VALUES` in the extractor); artifacts
  are priceless and have no value. Potions and scrolls are consumables and may
  repeat within a hoard (see `isConsumable`).
- **Spell scroll `value` is the purchase price = 2 × scribe cost**, per
  `docs/spell-scroll-costs.md`. Do not assign the scribe cost as `value`.
- **Never hardcode data counts.** `public/items.json` and `public/objects.json`
  change as the pipeline runs (currently 322 items and 191 objects); tests and UI
  must read from the data, not assert fixed totals.
- **`public/items.json` must be ASCII-only.** Fix mapping gaps in the extractor
  (`ASCII_MAP`), never by hand-editing the JSON.
- **Scripts beat docs when they disagree.** `scripts/classify-themes.py` is
  authoritative over `docs/theme-rubric.md`; `docs/theme-reference.json` themes
  override the rubric when an item is named there.

## Data pipeline

The item data is derived, not authored: SRD PDF → `scripts/extract-srd-items.py`
→ `public/items.json` (themes assigned via `scripts/classify-themes.py`).
`public/objects.json` is static curated data.

- Use the dedicated agent instructions in
  `.github/agents/srd-item-extractor.agent.md` for extraction work, including
  the draft 2020-12 schema validation command (the installed `ajv` is v6).
- Do not hand-edit PDF-derived item text. Fix the script and re-run it; spot-check
  counts, page boundaries, attunement, tables, empty descriptions, and `LC_ALL=C
  grep -c '[^ -~]' public/items.json` (must be `0`).
- After extracting, confirm themes via `python3 scripts/classify-themes.py
  --eval --holdout` and validate both JSON files against their schemas.
- Update `README.md`, `docs/theme-rubric.md`, and schema enum values in the same
  change when the data contract changes.

## Testing

- **Unit** (`tests/unit/*.test.ts`): Vitest, `environment: 'node'`, globals are
  **off** — import `describe`, `it`, `expect`, `vi` from `vitest`. Cover services
  and pure helpers. `tsconfig.tests.json` typechecks this directory, so new
  tests must live under `tests/unit`.
- **E2E** (`tests/e2e/*.spec.ts`): Playwright with Chromium. The config starts
  its own dev server on `127.0.0.1:4173` under the `/dnd-5e-loot-generator/`
  base path. Use role/label locators and assert structure/flows, never specific
  random rolls. Reuse `setRangeValue` for range inputs.
- Add or update tests with every behavior change. New UI behavior needs an e2e
  assertion; new service logic needs unit tests. There is no React component
  test stack (no Testing Library) — do not add one unprompted.
- Before declaring work done, run: `npm run lint`, `npm run typecheck`,
  `npm run test:unit`, and `npm run test:e2e` for UI changes. All four gates are
  green on `main` today; keep them that way.

## Source control workflow

`main` is the only development branch. `gh-pages` is a generated deployment
branch: never branch from it, commit to it, or push it manually.

**Hard rule:** never commit, push, open or edit a PR, merge, approve, or comment
on a PR/issue unless the user explicitly asks for it in that turn. Making file
edits is not permission to commit, and earlier commits in the session do not
carry over. Creating a local feature branch as preparation is fine only when the
user asked for the change; it never authorizes a commit or push. Show the
proposed commit message and wait for approval before committing.

### Verified repository settings

Checked against GitHub on 2026-12-11 with `gh api`; re-check before relying on
any of these.

| Setting | Value |
| --- | --- |
| Branches | `main` (protected), `gh-pages` (generated, unprotected) |
| Merge methods | Squash only; merge commits and rebase merges disabled |
| Auto-merge | Disabled at the repository level |
| Delete branch on merge | Enabled |
| Required checks | `Lint`, `Typecheck`, `Playwright e2e (chromium)`; not strict |
| Required approvals | 0 |
| Admin enforcement | Off — the owner/admin account can bypass branch protection |
| Direct pushes to `main` | Blocked for non-admins; technically allowed for the admin |
| Force pushes / deletion of `main` | Disallowed by protection; the admin can bypass |
| Templates / owners | No PR template, no issue templates, no `CODEOWNERS` |
| Pages source | `gh-pages` branch, `/` root, published by the deploy workflow |

Because the operating account is the repository owner, **branch protection will
not stop a mistaken direct push**. Follow the workflow below regardless of what
GitHub permits.

### Branches

- Never work directly on `main`. Branch from an up-to-date `main`:

  ```bash
  git switch main && git pull --ff-only && git switch -c <type>/<slug>
  ```

- The only merged PR so far used `refactor-app`; there is no established
  convention. Use lowercase kebab-case with a type prefix: `feat/`, `fix/`,
  `refactor/`, `docs/`, `chore/`, or `test/` (for example
  `fix/spell-scroll-values`). No issue/ticket convention is in use (Issues is
  enabled but has no templates and no history), so do not invent ticket numbers.
- One logical change per branch. Keep refactors separate from behavior changes,
  and keep schema/data changes in their own PR when practical.
- After merge, delete the branch; GitHub is configured to delete it
  automatically.

### Commits

- One line, imperative, 25 words or fewer: `git commit -m "..."`. No body, no
  `Co-authored-by`, and no other trailers.
- Match the existing style. A `[Loot & Lore]` prefix is used for broad or
  release-level changes; ask the user if unsure, and do not invent a ticket
  prefix.
- Include only intended files. Generated and ignored paths (`dist/`,
  `playwright-report/`, `test-results/`, `node_modules/`, `.DS_Store`, `.env`
  files) must never be staged.
- Never commit secrets, tokens, or personal data.

### Pull requests

- All changes land through a PR into `main`. Open the PR against `main`, never
  `gh-pages`. Branch protection requires a PR for non-admins, but the owner can
  bypass it — open the PR anyway.
- A draft PR is fine while work is in flight; mark it ready only after the full
  local gate passes. The only merged PR so far was opened ready, so this is a
  recommendation, not a repository rule.
- The PR title becomes the squash commit subject (GitHub appends `(#N)`), so
  write it as a single-line summary of the change.
- There is no PR template, no issue templates, and no `CODEOWNERS` file. Use this
  body shape: **Summary** (what and why), **Changes** (bullet list), **Test
  plan** (commands run and their actual results), and **Notes/risks** (UI
  changes: before/after or screenshots). Do not claim approvals, applied labels,
  or check results that are not real.
- Before opening or marking ready, run `npm run lint`, `npm run typecheck`,
  `npm run test:unit`, `npm run build`, and `npm run test:e2e` for UI changes.
  Report real results, not expectations.
- Do not add labels, projects, reviewers, or auto-merge unless asked. Default
  labels exist, but no workflow assigns them, and auto-merge is disabled.
- Never post a review or comment on a PR without an explicit request.

### Merging

- Squash merge only: merge commits and rebase merges are disabled. Do not
  change the repository merge settings.
- Auto-merge is disabled at the repository level. Never merge, enable auto-merge,
  or delete a remote branch without an explicit request. Passing checks do not
  imply approval — the protection rule requires zero approving reviews.
- Do not merge with failing required checks, unresolved conflicts, or a branch
  that no longer matches the requested scope.
- Do not force-push `main` or rewrite shared history. Protection disallows force
  pushes and deletion on `main`, but the admin can bypass it. Force-push a
  feature branch only when it is yours and no one else is working on it.

## CI and deployment

- **PR gate** (`.github/workflows/pr-checks.yml`): three required status checks —
  `Lint`, `Typecheck` (also runs unit tests), and `Playwright e2e (chromium)`.
  Do not rename jobs (that silently un-requires them) and do not add
  `paths`/`paths-ignore` filters (a skipped required check blocks the PR).
- The required checks are not *strict*, so a PR does not need to be rebased onto
  the latest `main`; still resolve conflicts and update the branch when `main`
  moves in a way that affects the change.
- **Deploy** (`.github/workflows/deploy-pages.yml`): every push to `main` lints,
  typechecks, builds, and force-pushes `dist/` to `gh-pages`. Never edit
  `dist/`, `gh-pages`, or generated build output by hand; never commit `dist/`.
- Use `npm ci` (not `npm install`) when reproducing CI, and do not bump major
  versions (React 19, TypeScript 6, Vite 8, ESLint 10, Vitest 5) without asking;
  weigh the maintenance cost first.

## Do not

- Add a backend, serverless function, or runtime API dependency.
- Hardcode `/dnd-5e-loot-generator/` or a domain in `src/`; use
  `import.meta.env.BASE_URL` (and Vite's `base`) so the app works from a
  subdirectory.
- Edit `dist/`, any generated file, or data JSON by hand when a script owns it.
- Change a schema/enum without updating the data, parser, tests, and docs.
- Add a CSS framework, state library, router, or test library unprompted.
- Assume the full JSON schema is mirrored in `src/types.ts`: `attunement` and
  item `value` exist in data/schema but are currently omitted from the parsed
  `MagicItem` type. Extend the parser and type together if the UI needs them.
- Rely on network access in unit tests; mock `fetch`/`Math.random` as the
  existing suites do.

## Definition of done

- `npm run lint`, `npm run typecheck`, and `npm run test:unit` pass; e2e passes
  for UI changes.
- New/changed behavior has tests, and JSDoc/docstrings cover new artifacts.
- JSON data validates against its schema and stays ASCII-only when regenerated.
- `README.md` and `docs/` reflect the change; edited Markdown passes
  `markdownlint-cli2` (use the repo's local config or the shared agentic-ai
  config).
- No secrets or PII, no stray build artifacts, and no commit/push without the
  user's explicit request.

## Where to look first

| Question | File |
| --- | --- |
| How do rolls, CR bands, and rarity weights work? | `src/data/treasureRules.ts`, `src/services/treasureRoller.ts` |
| How is coin/object conversion calculated? | `src/services/lootConverter.ts`, `src/constants.ts` |
| How is the copyable output built? | `src/services/cleanOutput.ts`, `lootFormatter.ts` |
| How is data loaded and validated? | `src/services/lootDataLoader.ts`, `lootDataService.ts` |
| How are themes assigned? | `scripts/classify-themes.py`, `docs/theme-rubric.md` |
| How was item data extracted? | `scripts/extract-srd-items.py`, `.github/agents/srd-item-extractor.agent.md` |
| How does the UI compose? | `src/App.tsx`, `src/components/`, `src/App.css` |
| What does CI require? | `.github/workflows/pr-checks.yml`, `README.md` |
