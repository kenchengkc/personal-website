# Ken Cheng: personal site

Portfolio and landing site for **kencheng.me**: Columbia CS, Creative Machines Lab,
projects (Quantiv, FDRE, Embers), research, publications, optional MDX posts, resume
download, and a contact form backed by **Resend**.

The UI is mostly bespoke CSS (see `app/globals.css`, `v2-*` layout) with
**Tailwind** used for PostCSS, theme tokens, and a few utilities. **Next.js
16** (App Router), **React 19**, and **TypeScript**. Blog posts use
**gray-matter** for front matter and **next-mdx-remote** to render MDX.

There is an **F1-inspired** hero (racing line + car silhouette), a **lights-out**
intro, starfield background, and **Vercel Analytics** in production.

## Development

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

Build uses webpack (`next build --webpack`) per `package.json`.

## Environment

```bash
cp .env.example .env.local
```

| Variable             | Purpose                                      |
| -------------------- | -------------------------------------------- |
| `RESEND_API_KEY`     | API key for the contact form                 |
| `CONTACT_TO_EMAIL`  | Inbox that receives submissions              |
| `CONTACT_FROM_EMAIL` | Verified sender (domain or `onboarding@resend.dev` for tests) |

Set the same values in the Vercel project for production.

## Where content lives

| Area | Location |
| ---- | -------- |
| Site copy, links, resume path | `lib/site.ts` |
| Homepage sections (hero, about, projects, contact, etc.) | `components/sections/*.tsx`. Project metrics, descriptions, research, and publication records live in **`data/portfolio.ts`**. |
| Publications strip on the homepage | **`components/sections/BlogList.tsx`** (static list; links out to papers) |
| Long-form posts under `/blog` | **`content/blog/*.mdx`** (or `.md`) with YAML front matter |
| Contact API | `app/api/contact/route.ts` |

Example front matter for `content/blog/your-post.mdx`:

```mdx
---
title: "Post title"
date: "2026-05-07"
summary: "Short summary."
tags: ["ML", "Systems"]
---

Post body…
```

Static files (logos, project media, PDF resume, credentials) live under
**`public/`** (e.g. `public/resume/`, `public/images/`, `public/media/`). Paths
are referenced as URLs from `/…` in components and `lib/site.ts`.

The September 30, 2026 content sync uses both the ML/data and software engineering
resumes. The main resume download is the software engineering version.
Preserve the newer project documentation behind the
Wasserstein and Aster entries when a shorter resume omits those findings. Keep
evaluation qualifications with the results: Quantiv's 31% weighted mean absolute
error improvement is from development validation; Amazon's comparison-time
reduction is survey-based; retrieval quality, latency, and storage figures describe
specific benchmarks. The lab's detector is implemented, with scientific evaluation
still pending. Previously removed awards should not be restored during resume syncs.

## Rebuild the Revision Index study

Use the [Revision Index experiment](https://github.com/kenchengkc/temporal-correctness/tree/65ecb3b97081381a778ecd585f07271befe0ea04)
checkout containing the six-transition simulation. The source rankings are
from commit `b3cdbee8681a0f90445f79bd8ea4b973d40c8028`. Run the following
from the website root, adjusting the sibling directory as needed.

```sh
(cd ../temporal-correctness && python -m examples.sklearn_history.transfer)
node scripts/generate-revision-study.mjs ../temporal-correctness
git diff -- data/revision-*.json
```

The generator checks the recorded Faiss results against both exact rankings,
including the API revisions. The homepage gets the first question’s two
rankings and the overall counts. The study loads all 30 questions and the
repair table. No network request or model download is needed to regenerate
those files.

## Checks

```bash
pnpm typecheck
pnpm lint
pnpm build
pnpm test:e2e
```

## Deployment

Configured for **Vercel** (`vercel.json`). Add the Resend-related env vars in
the dashboard and redeploy after changes.

Browser checks use Playwright. Install Chromium once with `pnpm exec playwright install chromium --only-shell`. The test commands start the local server when needed.

To verify the profile photo and KC fallback across Chromium, Firefox, and WebKit, install the other engines once with `pnpm exec playwright install firefox webkit`, then run `pnpm test:avatar`. The checks cover the homepage and all four study headers on initial load, after a reload, and with images blocked.

The hero draws each strand from a single image of pre-rendered digits. The browser loads one resolution and keeps the matching poster visible while the image decodes. When changing the artwork or its starting arrangement, bump both versioned paths in `components/hero/brain-assets.ts`, update the cache headers in `next.config.mjs`, and run `node scripts/generate-brain-posters.mjs` to regenerate both sizes and their posters.

To inspect first-load animation frame timing and a frame-by-frame filmstrip, run a production server on port 3001, then `node scripts/profile-brain-startup.mjs /tmp/brain-audit 4`. The last argument sets CPU slowdown; use `1` for normal speed. `AUDIT_URL` overrides the server URL. Timing measurements and compositor recordings run separately to avoid screenshot overhead skewing the results.

Set `AUDIT_MOBILE=1` for a 390 × 844 phone at 3× density or `AUDIT_IPAD=1` for an 820 × 1180 tablet at 2×. Both use 110 ms latency and 1.6 Mbps download speed. The report separates the first response byte, first contentful paint, poster, animated frame, artwork bytes and the first visible and interactive GitHub tiles.

The homepage includes a dated contribution snapshot and refreshes it near the viewport. Offline builds use `data/github-activity.json`. The build also versions media URLs so repeat visits can reuse images and video.

On Vercel, 10% of homepage loads sample Web Vitals and the hero and calendar timings after load. Filter runtime logs for `homepage-vitals`. Times are in milliseconds, except CLS, which is a score. The browser sends one report when the tab is hidden, with a coarse device category and no cookies, page URL or user identifier in the payload. Do Not Track and Global Privacy Control disable sampling.
