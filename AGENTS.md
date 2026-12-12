# AGENTS.md

Guidelines for AI agents working in `rupansh.github.io`.

## Project Vision

Evangelion-inspired, retro 80s/90s dark-themed personal portfolio for Rupansh Sekar.

- **Aesthetic**: High-contrast CRT terminal / NERV / Unit-01 industrial geometry (sharp borders, phosphor amber `#ff6a00`, Unit-01 purple `#6b2cf5`, neon green `#39ff14`, scanlines). Avoid generic modern SaaS UI patterns (soft drop-shadows, rounded pill cards, minimalist white-space templates). Must remain fully responsive across mobile and desktop.
- **Iterative workflow**: Design and refine pages iteratively with the user—especially custom project presentations in `/projects/` and bespoke 3D/2D scenes.

## Repository Layout

- `apps/web`: SolidJS + Vite MPA/SPA hybrid frontend (Sass, TypeScript, Babylon.js WebGPU, PixiJS).
  - MPA entries: `index.html` (Splash), `skills/index.html`, `projects/index.html`, `blog/index.html`, `contact/index.html`, `404.html`.
  - Persistent HUD chrome (`src/components/HudShell.tsx`): navigation, rotating CD now-playing widget, Nixie vacuum tube visitor counter, tech katana cursor, `© Rupansh Sekar.` footer.
- `apps/worker`: Cloudflare Worker + Durable Objects (`VisitorCounterDO`, `SpotifyNowPlayingDO`) + Hashnode GraphQL mirror.
- `packages/shared`: Shared TypeScript contracts (live events, Hashnode DTOs, skills, `AuthorshipClass`: `human | vibe | ai-assisted`).
- `docs/`: Minimal architecture notes. Only document non-obvious design decisions or invariants.

## Tooling & Commands

Environment is managed by Nix `devenv` (`devenv.nix`) with `pnpm` workspaces.

```bash
pnpm run dev:web        # Start Vite MPA dev server (port 5173)
pnpm run dev:worker     # Start Cloudflare Worker locally via Wrangler (port 8787)
pnpm run check          # Format check + ESLint + TypeScript typecheck + full build
pnpm run lint:fix       # Auto-fix ESLint issues
pnpm run format         # Format workspace with Prettier
```

If `node`/`pnpm` are not on the outer `PATH`, run via `devenv shell -- <cmd>` (or `.devenv/profile/bin`).

## Engineering Guardrails

1. **Aggressive bundle splitting**:
   - Keep initial splash HTML/JS lean; preserve the inline frame-0 retro boot loader in `apps/web/index.html`.
   - Never statically import `@babylonjs/core` or `pixi.js` in shared HUD components or initial page entry chunks. Any page/scene that needs 2D/3D graphics should load them via dynamic `import()` (and modular `@babylonjs/core/...` subpath imports) so pages that don't use them pay zero bytes.
2. **Backend & Durable Objects**:
   - Never expose Spotify or other private secrets in `apps/web`. GitHub Secrets are the source of truth and are synced to Cloudflare Workers in `.github/workflows/deploy.yml`.
   - Preserve `SpotifyNowPlayingDO` rate limits, >30s playback caching, song-end expiry, and zero-viewer idle shutdown.
   - Visitor counter updates must never block client rendering.
3. **Content authorship**:
   - Never generate descriptive sentences, bios, skill explanations, or conjured placeholder projects. Leave prose and project entries empty (or use terse structural/telemetry labels) so the user can author all portfolio copy themselves.
4. **Code quality & commits**:
   - ESLint (`--max-warnings=0`) and Prettier are enforced via `devenv` git hooks on every commit and in CI.
   - Commit on each major change with clear, concise commit messages.
   - Keep `docs/` brief—only record decisions the code itself does not make obvious.
