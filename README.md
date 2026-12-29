# Daily Vedic Life admin console

The staff console for Daily Vedic Life (formerly Upasona), a daily spiritual companion app by Bangladesh Agniveer. Editors, reviewers and moderators use it to manage the content and community. It talks only to the Daily Vedic Life API (`upasona-backend`) and stores no data of its own.

## What it covers

- **Content:** every content type, created, edited, imported and exported, with source and license on each item:
  - upasona sessions and schedules
  - pranayam and ashtanga
  - scripture, Sanskrit, daily mantras and the library
  - panjika, audio, videos and quiz
  - names and kids stories
  - temples, pandits, campaigns, events and forum settings
- **Workflow:** draft → review → approved → published, scheduled publishing, version history with restore, and one review queue across modules.
- **Tool screens:**
  - **Practice and scripture:** upasona schedule manager (calendar, validation, copy-forward, CSV import, completion analytics), Sanskrit course builder (drag and drop, snapshots), scripture import.
  - **Daily content and calendar:** daily mantra queue, quiz calendar and results, panjika day corrections.
  - **Assistant:** answer log and review, indexed documents, retrieval preview.
  - **Community:** temple submissions, pandit bookings and reviews, donations with refunds and reports, and the forum queue, reports and bans.
  - **Notifications:** campaigns with segments, A/B variants, scheduling, per-variant delivery stats and a delivery log (`/notifications/log`).
  - **Platform:** dashboard (active users, engagement, content inventory by type and status, donations by currency, funnels, popular content), users, roles and permissions, media library, translations, audit log and settings.

## How it works

- **Next.js 16 App Router.** Most screens are client components that use TanStack Query.
- **Backend-for-frontend:**
  - The browser never sees a token. `/api/auth/*` signs in with an email or phone OTP and stores the tokens in httpOnly cookies.
  - Every API call goes through `/api/proxy/*`, which forwards the token and refreshes it once on a 401.
  - `src/proxy.ts` sends visitors without a staff session to `/login`. The API itself checks every permission.
- **Forms come from the API's OpenAPI document:**
  - `pnpm gen:api` copies it into `src/generated/`.
  - `src/lib/resources.ts` lists each content type: its path, list columns and references.
  - `SchemaForm` builds the form from the request schema, including localized fields (bn, en, hi, sa side by side; Bangla required), references, media pickers and nested lists.
- **Permissions:** the sidebar and buttons follow the signed-in role's permissions from `/admin/rbac/me`.
- **Theme and language:** the top bar (and the sign-in page) switches between system, light and dark themes and between English, Bangla and Hindi. Both choices are saved per browser (`localStorage`). The theme is applied by an inline script before the first paint. The Bangla and Hindi interface covers the sidebar, content-type names, the shared list, editor and workflow screens, and sign-in (`src/lib/i18n.ts`); form field labels and the specialised tool screens stay in English. Content is always edited in all four languages.

## Name and logo

`src/lib/brand.ts` holds the product name and Bangladesh Agniveer's name and tagline. "Upasona" now only names the worship feature, plus internal names such as `UPASONA_API_URL`, API paths and storage keys.

- **Daily Vedic Life** leads everywhere: `public/logo.svg` in the sidebar and on the sign-in page. `src/app/favicon.ico` (16, 32 and 48 px) and `src/app/apple-icon.png` (180 px, square corners) are rendered from it, so re-export both when it changes. The Om is outlined from Noto Sans Devanagari (SIL Open Font License), with a flame as its bindu.
- **Bangladesh Agniveer** is shown on the sign-in page and under the name in the sidebar. `public/agniveer-logo.jpg` is its own logo, scaled to 640 px from [its "About us" page](https://www.agniveerbangla.org/2018/03/aboutus.html).

Organisations with their own app keep their own name in the sidebar.

## Run it locally

You need Node 22, pnpm, and the API running with its database seeded. See `upasona-backend/docs/setup.md`.

```bash
cp .env.example .env.local      # UPASONA_API_URL=http://localhost:3000
pnpm install
pnpm dev --port 3001            # http://localhost:3001
```

Sign in as the seeded super admin, `admin@upasona.local`. Outside production the API accepts the code in its `OTP_DEV_CODE` (`123456` in the example env).

When the API changes, regenerate the schema copy and commit it:

```bash
pnpm gen:api                    # reads ../upasona-backend/docs/openapi.json, or OPENAPI_SOURCE
```

## Checks

| Command | What it does |
|---|---|
| `pnpm lint` | ESLint (Next.js core web vitals and TypeScript rules) |
| `pnpm typecheck` | Generates route types, then runs `tsc` |
| `pnpm test` | Unit tests (Vitest) for form values, dates, display helpers, resources, theme, interface translations, campaign stats and dashboard totals |
| `pnpm build` | Production build (standalone output) |
| `pnpm test:e2e` | Playwright tests against a running console and API |

The e2e suite needs the API running with seed data and the console on port 3001:

```bash
pnpm build
cp -r .next/static .next/standalone/.next/static
cp -r public .next/standalone/public
PORT=3001 UPASONA_API_URL=http://localhost:3000 node .next/standalone/server.js &
pnpm exec playwright install chromium   # first time only
pnpm test:e2e
```

The suite covers:

- the sign-in redirect
- the dashboard and its table view
- CSV import, with both the dry-run report and a blocked invalid file
- the review queue and draft → review → approved → published
- a non-staff account being refused
- an editor being denied Roles and permissions, in the sidebar, on the page and at the API

The tests clean up the items they create. Each run makes three OTP requests, and the API allows five a minute per address, so wait a minute between quick reruns.

## CI

`.github/workflows/ci.yml` runs lint, typecheck, unit tests and the build on every push and pull request.

The e2e job needs the private backend repository. To turn it on:

1. Set the repository variable `RUN_E2E` to `true`.
2. Add a secret `BACKEND_REPO_TOKEN` with read access to `upasona-backend`.

## Deploy

```bash
docker build -t upasona-admin .
docker run -p 3001:3001 -e UPASONA_API_URL=https://api.example.org upasona-admin
```

Before deploying:

- Serve the console over HTTPS on its own origin, and add that origin to the API's `CORS_ORIGINS`.
- Allow the console's origin in the storage bucket's CORS for `PUT`, so media uploads can go straight to storage from the browser.
