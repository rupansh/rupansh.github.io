# Architecture & Non-Obvious Decisions

Keep this folder lean. Only record invariants, contracts, and tradeoffs that are not immediately obvious from reading the code.

## 1. Hybrid MPA + SPA Bundle Strategy

- **MPA boundaries**: Each primary section (`/`, `/skills/`, `/projects/`, `/blog/`, `/contact/`, `/404.html`) is an independent Vite HTML entry point. Cross-document `@view-transition { navigation: auto; }` handles smooth transitions without shipping a monolithic SPA router.
- **SPA inside pages**: Interactive drill-downs (expanding skill subsections, reading individual Hashnode posts via `?post=<slug>`, interactive project showcases) stay client-side within their entry page.
- **Lazy engine loading**:
  - `@babylonjs/core` (WebGPU + WebGL2 fallback) and `pixi.js` must never be statically imported into the shared HUD chrome or initial critical entry chunks.
  - Any page or interactive showcase (Splash, Skills, bespoke `/projects/` scenes, etc.) may dynamically `import()` them on demand so unused pages pay zero engine cost and initial paint stays instant.
  - For Babylon.js, always import granular subpaths (`@babylonjs/core/...`) rather than the barrel `@babylonjs/core`.
  - **3D Bust Model**: [unit01-stage.ts](../apps/web/src/scenes/unit01-stage.ts) loads `/models/unit01.glb`, an edited derivative of ["Mech bust"](https://skfb.ly/oN7QU) by Just8, licensed under [Creative Commons Attribution 4.0](http://creativecommons.org/licenses/by/4.0/) (Blender planar-dissolved, CAD-edge extracted, recolored, and stripped of 4K textures, ~832 KiB gzipped), pairing unlit void-black hidden-line hulls with skinned `LINES` contour meshes (`LineListDrawMode`) and blending the skeletal roar (`62%–91%`) smoothly into the idle loop (`0%–34%`).
  - **Blender MCP Tooling**: `.agents/plugins/blender-mcp/` registers `bpy-dev/blender-mcp`, backed by `pkgs.uv` and the opt-in `devenv -P blender` profile (`pkgs.blender`, kept out of the default profile so CI stays lean).
- **Instant-paint retro loader**: `apps/web/index.html` inlines the boot loader markup and CSS so it renders on frame 0 before any JS downloads.

## 2. Cloudflare Worker & Durable Object Invariants

- **`VisitorCounterDO`**:
  - Approximately unique visitor counting via a persistent 4 KiB HyperLogLog (`p=12`, 4096 registers, LinearCounting small-range correction, ~1.6% error at scale). Visitor identities (`CF-Connecting-IP` normalized to `/64` for IPv6 + `User-Agent`) are hashed with SHA-256 and a per-DO random salt so no PII/IPs are stored, and returning visitors trigger zero storage writes.
  - Non-blocking background updates: client sends `POST /api/visitors/hit` (`keepalive: true`) once per session and subscribes to live counts via WebSocket Hibernation (`GET /api/visitors/ws`).
  - Cached in `sessionStorage` so MPA navigations render the Nixie vacuum tubes immediately with zero flash.
- **`SpotifyNowPlayingDO`**:
  - **Zero-viewer idle rule**: `alarm()` never calls Spotify and never reschedules if `getWebSockets().length === 0` and no visitor was active in the last 60s.
  - **>30s playback rule**: Tracks with `progress_ms < 30_000` are **not** cached; an alarm is scheduled to re-check in 30s. Once `progress_ms >= 30_000`, the track + album art URL is cached until `now + remainingMs` (song end), with an alarm scheduled just after song end to refresh if viewers remain connected.
  - **Auto-requeue**: Any fresh WebSocket or HTTP request wakes the DO and requeues polling if the cache is stale/empty.
  - **Concrete rate limits**: Minimum 15s between upstream Spotify calls, maximum 18 upstream calls per 5-minute rolling window, and full respect for `429 Retry-After`.
- **Hashnode Blog Mirror**: `apps/worker/src/hashnode.ts` fetches `https://<HASHNODE_HOST>/rss.xml` (Hashnode moved public `gql.hashnode.com` behind Pro) and parses full `<content:encoded>` HTML via the shared parser in `packages/shared/src/hashnode-rss.ts`; Vite proxies `/_hashnode/rss.xml` during local `dev:web`.

## 3. CI/CD & Secrets Source of Truth

- **GitHub Secrets** (pushed to Cloudflare Worker automatically on every push to `master`/`main` via `wrangler secret bulk`):
  - `CLOUDFLARE_API_TOKEN`
  - `CLOUDFLARE_ACCOUNT_ID`
  - `SPOTIFY_CLIENT_ID`
  - `SPOTIFY_CLIENT_SECRET`
  - `SPOTIFY_REFRESH_TOKEN`
- **GitHub Repository Variables**:
  - `VITE_WORKER_URL` (deployed `*.workers.dev` or custom API domain)
  - `VITE_HASHNODE_HOST` (defaults to `rupansh.hashnode.dev`)
- **Hosting**: `apps/web/dist` is force-published as an orphan commit to the `gh-pages` branch (served by GitHub Pages).
