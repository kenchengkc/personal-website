# [Ken Cheng](https://kencheng.me)

My portfolio includes three interactive studies. Each lets you inspect the underlying measurements and share a selected comparison.

- [MLflow](https://kencheng.me/projects/mlflow) compares query plans for two queues of one million traces.
- [Aster](https://kencheng.me/projects/aster) compares simulation costs on a CPU and an A100 GPU.
- [Quantiv](https://kencheng.me/projects/quantiv) shows forecast errors at 25 lead times before earnings. The charts use the original benchmarks. The [historical replay](https://github.com/kenchengkc/quantiv/blob/main/docs/PAIRED_BENCHMARKS.md) also measures the effect of calibration.

## Development

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000). To send messages through the contact form, copy [.env.example](.env.example) to `.env.local` and configure a Resend key, verified sender and recipient. The rest of the site runs without them.

| Change | Start here |
| --- | --- |
| Projects, measurements, publications and sources | [Portfolio data](data/portfolio.ts) |
| Links and résumé | [Site settings](lib/site.ts) |
| Homepage and gallery | [Page](app/page.tsx), [sections](components/sections), [artwork](components/projects) |
| Interactive studies | [Study routes](app/projects/%5Bslug%5D/page.tsx), [controls and charts](components/studies) |
| Optional MDX posts | [Blog](content/blog), [front matter](lib/blog.ts) |

## Verification

```sh
pnpm exec next typegen
pnpm typecheck
pnpm lint
pnpm build
pnpm exec playwright install chromium --only-shell
pnpm test:e2e
```

Playwright starts the site when needed. For profile photo fallback checks across all three browser engines, install Firefox and WebKit with `pnpm exec playwright install firefox webkit`, then run `pnpm test:avatar`.

## First paint and animation

The homepage inlines a small rain preview and places gallery styles after the introduction. Each screen downloads one poster and a matching sheet of digits. The poster stays visible while the sheet decodes. The [GitHub activity route](app/api/github-activity/route.ts) validates each calendar before caching it.

When the artwork changes, update the versioned paths in [brain-assets.ts](components/hero/brain-assets.ts) and [next.config.mjs](next.config.mjs). Run `node scripts/generate-brain-posters.mjs` to rebuild both resolutions.

After a production build, run `pnpm start --port 3001`. In another terminal, capture first paint, the first animated frame, GitHub tile timing and a filmstrip on a simulated 390 × 844 phone.

```sh
AUDIT_MOBILE=1 node scripts/profile-brain-startup.mjs /tmp/brain-audit 4
```

The last argument controls CPU slowdown. Use `1` for normal speed, omit `AUDIT_MOBILE` for desktop, or set `AUDIT_URL` to profile a different deployment.
