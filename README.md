# MoonTracker

A private, single-user life OS for an ADHD brain and a developer workflow:
Today's three anchors with a focus timer, a frictionless Inbox, a Dev workspace,
Meetings with prep and notes, and soft daily routines.

React 19 · Vite · TypeScript · Tailwind CSS 4 · `motion/react` · Hono · libSQL/SQLite + Drizzle · Zod.

## Run it locally

```bash
npm install
cp .env.example .env
npm run hash-password        # paste the two printed lines into .env
npm run db:seed              # optional: a realistic sample week
npm run dev
```

Open http://127.0.0.1:5173 and unlock with your password.
The database is a local SQLite file at `data/moontracker.db`; migrations run automatically.

## Deploy to Vercel

1. Create a hosted libSQL database (for example Turso; it is available from the Vercel Marketplace).
   Vercel Functions have no persistent disk, so a local SQLite file would be lost between requests.
2. Import the repository in Vercel. `vercel.json` already sets the Vite build, the `/api` function and headers.
3. Add environment variables: `APP_PASSWORD_HASH`, `SESSION_SECRET`, `DATABASE_URL`, `DATABASE_AUTH_TOKEN`.
4. Deploy. Migrations run on the first API request. To seed the hosted database, run
   `npm run db:seed` locally with `DATABASE_URL` and `DATABASE_AUTH_TOKEN` pointing at it.

## Keyboard

| Keys | Action |
| --- | --- |
| `Cmd/Ctrl + K` | Quick capture to Inbox, from anywhere |
| `Enter` | Save a capture, task, step or item |
| `Esc` | Close the top-most modal or drawer |

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | API + web with hot reload |
| `npm run build` | Build the frontend into `dist/` |
| `npm run typecheck` | Type-check everything |
| `npm run hash-password` | Generate `APP_PASSWORD_HASH` and `SESSION_SECRET` |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` (or the local file) |
| `npm run db:seed` | Replace the sample data with a fresh realistic week |
| `npm run db:wipe-seed` | Remove only the sample data; your own entries stay |
| `npm run db:generate` | Create a migration after editing `server/db/schema.ts` |

## How it is put together

- **Theme engine** — colour tokens (`src/styles/tokens/colors.css`) and font tokens
  (`src/styles/tokens/fonts.css`) are separate layers. Default Tailwind colours are removed; every tint is
  mixed from the six palette colours. Palettes, font pairings and bundles are Zod-validated JSON
  (`shared/theme.ts`), stored in the database and mirrored to `localStorage`. An inline script in
  `index.html` paints the saved theme before first render, so there is no flash.
- **Motion** — shared presets in `src/lib/motion.ts` (silky spring, gentle ease). The app respects the
  operating system's reduced-motion setting.
- **Vault** — one password, hashed with scrypt. Unlocking sets a signed `HttpOnly`, `SameSite=Lax`
  session cookie (`Secure` in production). Every API route except health and auth requires it.
- **API** — one Hono app (`server/app.ts`), served by `server/index.ts` locally and by `api/index.ts` on Vercel.
