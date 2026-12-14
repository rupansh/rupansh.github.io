# Architecture & Non-Obvious Decisions

Keep this folder lean. Only record invariants, contracts, and tradeoffs that are not immediately obvious from reading the code.

## 1. Hybrid MPA + SPA Bundle Strategy

- **MPA boundaries**: Each primary section (`/`, `/skills/`, `/projects/`, `/blog/`, `/contact/`, `/404.html`) is an independent Vite HTML entry point. Cross-document `@view-transition { navigation: auto; }` handles smooth transitions without shipping a monolithic SPA router.
- **SPA inside pages**: Interactive drill-downs (expanding skill subsections, reading individual Hashnode posts via `?post=<slug>`, interactive project showcases) stay client-side within their entry page.
- **Lazy engine loading**:
  - `@babylonjs/core` (WebGPU + WebGL2 fallback) and `pixi.js` must never be statically imported into the shared HUD chrome or initial critical entry chunks.
  - Any page or interactive showcase (Splash, Skills, bespoke `/projects/` scenes, etc.) may dynamically `import()` them on demand so unused pages pay zero engine cost and initial paint stays instant.
  - For Babylon.js, always import granular subpaths (`@babylonjs/core/...`) rather than the barrel `@babylonjs/core`.
  - **3D Bust Model**: [unit01-stage.ts](../apps/web/src/scenes/unit01-stage.ts) loads `/models/unit01.glb`, a Unit-01 berserk bust (fan study), reduced in Blender to ~60k triangles. Nothing in the scene is lit, so the file carries no colour or normal map, only a 1K emissive map. Its only required extension is `KHR_mesh_quantization` (int8 normals/tangents; the stage imports that loader extension explicitly, and nothing needs a decoder download). One mesh carries a PBR triangle primitive whose emissive map holds the eyes and green accents (the stage tints it toward crimson during a roar) plus three `LINES` primitives (`cad_edge_body/head/glow`, crease edges sharing the same vertices and skin), a skin (`root > head > jaw`, plus `teeth_upper` / `teeth_lower` bones whose translation lays the fangs flat on the gums) and one 18 s `anim` clip: mouth shut and teeth retracted at idle, fangs out only in the roar. The splash always draws the wireframe (line primitives over an unlit dark hull that keeps the emissive map). The stage plays the skeletal roar window (`62%–91%`) and blends back into the idle loop (`0%–34%`); new clips must keep those windows.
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

## 4. Responsive Layout Invariants

- **One scale knob**: sizes are in `rem` off `html { font-size }` (87.5%, i.e. 14px at the browser default; 100% from 1800px wide; 112.5% from 2400px; 137.5% from 3200px). Add panel sizes in `rem`, not `px`, or they stop scaling on large monitors. `$fs-micro` is the smallest label size; nothing goes below it.
- **Phones (≤ `$bp-sm`)**: the header scrolls away and `.hud-nav` becomes a fixed key bank at the bottom edge; `.hud-layout` reserves its height. Under 300px of height (400–500% zoom) the bank stays in the header, and under 600px the header is not pinned, so pinned chrome never takes a large share of a short view. Full-bleed stages fill the space left by header and footer through the grid on `.hud-main--fullbleed`, so no page hard-codes the header height.
- **Splash stack (≤ `$bp-md`)**: the canvas stays `position: absolute` but is placed with `grid-area`, which makes its grid area the containing block. It covers the rail and the open row only, so the panels below can never hide the model, and `unit01-stage.ts` aims the camera at the head at every aspect ratio.
- **Touch**: `@media (pointer: coarse)` raises keys to 44px and sets `touch-action: pan-y` on the splash canvas so a vertical swipe scrolls the page. Hover looks sit behind `(hover: hover) and (pointer: fine)` (the `hover` / `hover-focus` mixins in `_tokens.scss`), so a tap never leaves a key highlighted.
- **Canvas in a grid**: a track holding a canvas is `minmax(0, 1fr)`, never bare `1fr`. The renderer sets the canvas width in pixels, and a bare `1fr` track cannot shrink below it, so the stage keeps its old width when the window narrows.
- **Sticky**: only `html` has `overflow-x: hidden`; `body` uses `clip`. `hidden` on both makes `body` a scroll container and silently breaks every `position: sticky`. `HudShell` publishes the pinned header's height as `--hud-h` (0 when it is not pinned); anything that pins or scrolls to just below the header offsets by it.
- **No reflow on data**: the now-playing widget has a fixed width per breakpoint and the skills workstation a fixed height (the dossier scrolls inside), so a track arriving or a skill being picked never moves the page.
