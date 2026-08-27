# Architecture plan

Agent instructions for planning and building this repo's future. Read this before proposing infrastructure, dependencies, or backend work. It records decisions already made, the reasons behind them, and the order work should happen in. Pair it with `CLAUDE.md` (code conventions) and the MVP plan (product scope).

## What this app is

A book app that closes the loop from discovery to acquisition: see a book anywhere, check your library, buy it from an indie shop, track it. Tracking features are table stakes. The buy/borrow layer is the wedge. Built by a solo developer. Every architecture choice optimizes for one person shipping with AI-agent help, low fixed cost, and reliability over raw speed.

## Current state (Stage 0)

The repo is a zero-dependency static prototype:

- `shared/engine.js`, `shared/data.js`, `shared/textures.js`: framework-free vanilla JS. Views, the hardcover open/flip stage, hardcoded catalog.
- `styles/03-night-study.html`: the only maintained style. The other four build but are abandoned. Never extend them.
- `build.mjs`: inlines shared CSS/JS and assets into standalone `dist/*.html`.
- No backend, no database, no accounts. All data lives in `data.js`.

Do not add a backend, framework, or database to Stage 0 work. Prototype fixes stay dependency-free.

## Target stack (decided, do not relitigate)

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript everywhere | Strongest AI-agent support. One language for app, API, and ETL. The compiler catches agent mistakes before runtime. |
| Framework | Next.js (App Router) | Web-first per the MVP plan. API routes keep us API-first without a second service. |
| Hosting | Vercel | Git-push deploys, preview URLs per commit, zero ops. Hobby tier during free beta; Pro ($20/mo) once affiliate links earn revenue, since Hobby bars commercial use. |
| Database | Supabase Postgres | Postgres is the system of record per the MVP plan. Supabase bundles auth, which removes a whole integration. Free tier for beta, Pro ($25/mo) after. |
| ORM | Drizzle | Schema as typed code. Agents read and modify it safely. Generated migrations. |
| Auth | Supabase Auth | Bundled. Do not add Clerk, Auth0, or NextAuth. |
| Search | Postgres full-text | Per the MVP plan. Move to OpenSearch only if measurements demand it. |
| Batch ETL | GitHub Actions scheduled workflows | The monthly Open Library ingest is long-running batch work. It does not fit serverless functions. Actions is free and already next to the code. |
| Background jobs | Vercel cron for dedup and enrichment sweeps | Per-lookup enrichment fits serverless. Only the bulk ingest goes to Actions. |

Cost ceiling: $0/mo during free beta, roughly $45 to $50/mo once commercial (Vercel Pro plus Supabase Pro). Any proposal above that needs an explicit revenue trigger. AWS was rejected on cost and ops burden; do not reintroduce it.

## Hard constraints from the MVP plan

These come from product research and legal terms. Treat them as invariants.

- Seed the catalog from Open Library monthly CC0 bulk dumps into our own tables. Open Library's terms bar using its live API as a third-party backend. Never call it per-request in production.
- Enrich sparse records at first lookup: Google Books first, ISBNdb Basic as paid fallback. Cache every result in our tables. Never re-fetch.
- Ingest a filtered subset of the dump, not all 20M+ editions. Start with English-language works that have ISBNs. The full dump does not fit the database budget and the MVP does not need it.
- Borrow layer is deep links only: home-library picker plus `link.overdrive.com` and WorldCat URLs. OverDrive's availability API is closed to third parties. Live availability is out of scope until deep-link engagement proves demand.
- Buy layer: Bookshop.org affiliate links (10%) and Libro.fm via Awin. One redirect endpoint stamps tracking parameters so click-through is measurable per book page.
- Conversation layer is curated links stored as typed records. No scraping, no bulk ingestion of Reddit/TikTok/X content. Official embeds only where each platform's terms allow.
- No AI-generated summaries of users or their reading habits. Fable's 2025 incident is the cautionary tale.
- No native ebook reading, no Kindle sync, no social feeds at MVP. Deferred, not forgotten.

## Migration path

Work happens in stages. Do not skip ahead. Each stage ships something usable.

### Stage 1: publish the prototype (now)

Goal: a public URL people can try, at $0.

1. Extend `build.mjs` to emit a `dist/site/` variant with full HTML documents (the current output strips the document skeleton for artifact embedding) and copy `index.html` plus `assets/` into it.
2. Add `vercel.json`: build command `node build.mjs`, output directory `dist/site`.
3. Connect the repo to Vercel. Every push to `main` deploys; every PR gets a preview URL.

Definition of done: a shareable production URL and working preview deploys.

### Stage 2: Next.js shell around the engine

Goal: the prototype runs inside the target framework without a rewrite.

1. Scaffold Next.js with TypeScript in-place (`app/`, keep `shared/` as-is).
2. Mount the existing engine in a client component. It is framework-free JS, so wrap it rather than porting it.
3. Move the catalog from `data.js` into typed data behind a `getCatalog()` boundary so the source can later switch from static file to database without touching the engine.
4. Port pages incrementally. The engine's stage (open/close/flip) stays untouched; see `.claude/skills/right-page-states` before editing it.

Definition of done: feature parity with Stage 1, deployed from the Next.js build.

### Stage 3: catalog foundation

Goal: real book data.

1. Supabase project. Drizzle schema: `works`, `editions`, `authors`, normalized per the MVP plan, with Postgres full-text indexes.
2. GitHub Actions workflow: download the monthly Open Library dump, filter to the working subset, load into Supabase. Idempotent, resumable, logged.
3. Enrichment worker as an API route: on first lookup of a sparse record, call Google Books, fall back to ISBNdb, write results to our tables.
4. Dedup job as a scheduled task from day one. Catalog hygiene is the hidden workload; Fable and Italic Type both underestimated it.

### Stage 4: tracking core

Accounts (Supabase Auth), shelves, quarter-star ratings, DNF and reread as first-class statuses, Goodreads CSV import in onboarding, reading-year stats page.

### Stage 5: buy/borrow wedge

Affiliate redirect endpoint with per-book click-through analytics. Home-library picker. Libby and WorldCat deep links on every book page.

### Stage 6: conversation layer

Curated-link data model (source platform, URL, submitted-by, upvotes). Editorial seeding for the top 500 BookTok/Reddit titles. User submission with a moderation queue.

## Success metrics and triggers

Measure these; they drive the next decision.

- Affiliate click-through rate on book pages above 5%.
- Over 30% of active users set a home library in their first week.
- 40%+ of Goodreads importers log at least one book manually in their first month.
- If deep links underperform: move the borrow layer into a companion browser extension (the Library Extension model).
- If affiliate revenue lands under $0.50 per monthly active user per year: build the $4.99/mo Plus tier.
- If deep-link engagement is strong: pursue library-sponsored OverDrive API access.

## Rules for agents planning future work

- Propose the smallest change that ships the current stage. Name the stage in your plan.
- New dependencies need a reason tied to a stage deliverable. Prefer the platform (Supabase, Vercel, Actions) over new services.
- Anything touching money (new paid tier, plan upgrade, paid API) gets flagged to the owner before implementation, with monthly cost stated.
- Re-verify external terms and pricing at build time: Open Library terms, ISBNdb pricing, affiliate rates, Vercel and Supabase plans. This doc records decisions as of August 2026; the vendors will drift.
- Schema changes go through Drizzle migrations. Never hand-edit the database.
- Keep the engine portable. Nothing in `shared/` may import from Next.js.
- Update this document when a decision here changes. Record what changed and why in the section below.

## Decision log

- 2026-08: AWS dropped for Vercel + Supabase. Reasons: cost ($100+/mo baseline vs $0 to $50), ops burden on a solo developer, preview-deploy workflow, and agent-friendliness of a TypeScript-and-config stack over Terraform and IAM.
- 2026-08: TypeScript chosen as the single language. Reliability and iteration speed matter more than raw throughput at MVP traffic.
- 2026-08: Supabase over Neon. Neon's database is excellent, but Supabase bundles auth and storage the MVP needs anyway.
