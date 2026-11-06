# Writing desk operations

The public site is static. The writing desk is the only dynamic feature: Supabase stores posts, comments, likes, images, and subscribers. It continues to render the portfolio if Supabase is unavailable; only the interactive writing features are unavailable.

## One-time setup

1. Open the Supabase project used by the site, then open **SQL Editor**.
2. Run [`apps/web/src/lib/blog-schema.sql`](../apps/web/src/lib/blog-schema.sql) once if the blog tables do not exist yet.
3. Run [`apps/web/supabase/migrations/20261106_blog_public_interactions.sql`](../apps/web/supabase/migrations/20261106_blog_public_interactions.sql). This is required for the current site revision. It limits publishing and subscriber access to `kumardivyanshu118@gmail.com`, changes comments to moderation-first, and replaces public like rows with database functions.
4. In **Authentication → URL Configuration**, add the production URL and `http://localhost:4321` as redirect URLs. This makes the `/admin` magic-link callback work in both environments.
5. In **Storage**, create a public bucket named `blog-images`. Use a storage policy that allows writes only when `public.is_site_admin()` is true. Do not grant general authenticated upload access.
6. Add `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY` in Cloudflare Pages environment variables and in `apps/web/.env` for local development. The publishable key is safe to expose; never place a service-role key in the client or in Cloudflare Pages build output.
7. If email notifications are wanted, configure the Resend values used by the database function before publishing a post. If they are not configured, remove or disable the notification trigger rather than leaving a placeholder API key in the function.

## Publishing a post

1. Go to `/admin`.
2. Sign in with `kumardivyanshu118@gmail.com`.
3. Create a draft, write the note, select a category, and save it.
4. Check the public permalink in a private browser window.
5. Publish only after the permalink, code blocks, and external links look correct.

## Moderating comments

New comments are intentionally not public on arrival. In `/admin`, the **Comment review** section lets you approve or delete them. Once approved, a comment is visible on the corresponding post.

## Before every deploy

Run these commands from the repository root:

```bash
pnpm typecheck
pnpm build:web
```

For a local preview, run `pnpm preview:web` and open the address Astro prints. Check the home page, every selected-work page, the writing index, one blog post, and the contact page at both a desktop and a narrow mobile width.

## Refreshing contribution data

The checked-in GitHub snapshot is deliberately the fallback, so the public site does not fail when the GitHub API does. To refresh it before a release, set a scoped `GITHUB_TOKEN` locally and run:

```bash
GITHUB_TOKEN=your_token node scripts/fetch-github-data.mjs
```

Review the generated `apps/web/src/data/github.json` before committing it. A closed pull request is not automatically a merged pull request.
