# Divyanshu Kumar · portfolio

An evidence-first portfolio for backend, data, and infrastructure engineering work.

The site is deliberately quiet. Instead of simulations and visual effects, it gives a hiring manager a quick path from a claim to the corresponding design document, pull request, report, or technical write-up.

## What is here

- Case studies organized as **context → constraint → design choices → public proof**.
- A technical focus page grounded in shipped work, not a framework word cloud.
- A Supabase-backed writing desk with a private owner dashboard, comments awaiting moderation, browser-local like tokens, and email subscriptions.
- A static Astro site that keeps its portfolio pages available if the writing API is unavailable.
- A small responsive interface with no analytics, autoplay, tracking, WebGL, scrolling runtime, or novelty interaction code.

## Current engineering record

- Google Summer of Code 2026, Debezium / Red Hat: host-based pipeline deployment for CDC workloads on ordinary hosts and VMs.
- Google Summer of Code 2025, MIT App Inventor: responsive mobile authoring layouts across 59 files.
- Open-source contributions in Debezium, Kubernetes SIGs Headlamp, nostream, and other projects.

The factual source for portfolio copy is [`docs/source/facts.md`](docs/source/facts.md). Do not add claims, performance figures, or employer names without a primary source.

## Architecture

```text
Cloudflare Pages
  └─ Astro static site
      ├─ Case studies and contact pages: static HTML and CSS
      └─ Writing desk (small React islands)
          └─ Supabase
              ├─ posts and images
              ├─ comments, approved by the owner before publication
              ├─ private like rows accessed only by scoped database functions
              └─ email subscriptions
```

## Local development

Requirements: Node.js 22+ and pnpm 9+.

```bash
pnpm install
pnpm dev:web
```

Then open the URL printed by Astro.

```bash
pnpm typecheck
pnpm build:web
pnpm preview:web
```

`pnpm build:web` writes the Cloudflare Pages artifact to `apps/web/dist`.

## Environment

Copy `apps/web/.env.example` to `apps/web/.env` for local development:

```env
PUBLIC_SUPABASE_URL=https://your-project.supabase.co
PUBLIC_SUPABASE_ANON_KEY=your-supabase-publishable-key
```

The publishable key belongs in the client. A Supabase service-role key does not.

## Writing desk operations

Read [the operational guide](docs/blog-operations.md) before enabling the dashboard in production. In particular, apply the database migration at [`apps/web/supabase/migrations/20261106_blog_public_interactions.sql`](apps/web/supabase/migrations/20261106_blog_public_interactions.sql) before deploying this revision.

## Contribution data

`apps/web/src/data/github.json` is a checked-in fallback so the portfolio does not depend on the GitHub API at runtime. To refresh it before a release:

```bash
GITHUB_TOKEN=your_token node scripts/fetch-github-data.mjs
```

Review the resulting diff. The refresh script counts a PR as merged only when GitHub supplies `merged_at`; a closed PR is not assumed to be merged.

## Deployment

Cloudflare Pages reads `wrangler.jsonc` and deploys `apps/web/dist`. Add the same public Supabase environment values in the Cloudflare Pages project settings, apply the writing-desk migration, build locally, then deploy through the existing GitHub-to-Cloudflare pipeline.
