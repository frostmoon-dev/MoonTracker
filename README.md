# MoonTracker

A private, single-user, local-first life OS for an ADHD brain and a developer workflow.
React 19 · Vite · TypeScript · Tailwind CSS 4 · `motion/react` · Hono · SQLite (better-sqlite3 + Drizzle).

## Run it

```bash
npm install
cp .env.example .env
npm run dev
```

Open http://127.0.0.1:5173. Vite proxies `/api` to the Hono API on `127.0.0.1:8787`.
The SQLite file is created at `data/moontracker.db` and migrations run on boot.

## Theme architecture

- **Colour layer** — `src/styles/tokens/colors.css`. Six base tokens (`--color-canvas`, `--color-surface`,
  `--color-muted`, `--color-ink`, `--color-accent`, `--color-warm`). Default Tailwind colours are removed;
  every tint is blended from these six with `color-mix`.
- **Font layer** — `src/styles/tokens/fonts.css`. `--font-display`, `--font-body`, `--font-mono`,
  switched independently of colour. Fonts are bundled locally (no CDN).
- **Schema** — `shared/theme.ts`. Zod schemas for `palette`, `typography` and `bundle` JSON documents,
  shared by the API and the UI.
- **Zero-flash hydration** — SQLite holds the active selection; `src/theme/engine.ts` mirrors the resolved
  variables to `localStorage`, and an inline script in `index.html` applies them before first paint.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | API + web with hot reload |
| `npm run build` | Typecheck and build the frontend |
| `npm run db:generate` | Generate a migration after editing `server/db/schema.ts` |
| `npm run db:studio` | Browse the database |
