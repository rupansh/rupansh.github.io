import { bindings, defineConfig, exports } from "cf/config";

/**
 * Secret-like files were detected but not read or migrated: .dev.vars.example. Only `secrets.required` entries are migrated.
 * @see https://developers.cloudflare.com/workers/configuration/secrets/
 */

export default defineConfig({
  worker: {
    name: "rupansh-portfolio-worker",
    compatibilityDate: "2025-03-01",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "src/index.ts",
    env: {
      ALLOWED_ORIGINS: bindings.text(
        "https://rupansh.github.io,http://localhost:5173,http://127.0.0.1:5173",
      ),
      HASHNODE_HOST: bindings.text("rupansh.hashnode.dev"),
      VISITOR_COUNTER: bindings.durableObject({
        /**
         * cf migrate: `VISITOR_COUNTER` binds to `VisitorCounterDO`, which this Worker exports. Use `exports.VisitorCounterDO` from `cloudflare:workers` (or `ctx.exports.VisitorCounterDO`) instead: it's typed, and in a Preview it stays inside the Preview. Then remove `VISITOR_COUNTER` from `worker.env`. `exports` needs a `compatibilityDate` of `2025-11-17` or later, or the `enable_ctx_exports` compatibility flag.
         * @see https://developers.cloudflare.com/workers/runtime-apis/context/#exports
         */
        worker: "rupansh-portfolio-worker",
        exportName: "VisitorCounterDO",
      }),
      SPOTIFY_NOW_PLAYING: bindings.durableObject({
        /**
         * cf migrate: `SPOTIFY_NOW_PLAYING` binds to `SpotifyNowPlayingDO`, which this Worker exports. Use `exports.SpotifyNowPlayingDO` from `cloudflare:workers` (or `ctx.exports.SpotifyNowPlayingDO`) instead: it's typed, and in a Preview it stays inside the Preview. Then remove `SPOTIFY_NOW_PLAYING` from `worker.env`. `exports` needs a `compatibilityDate` of `2025-11-17` or later, or the `enable_ctx_exports` compatibility flag.
         * @see https://developers.cloudflare.com/workers/runtime-apis/context/#exports
         */
        worker: "rupansh-portfolio-worker",
        exportName: "SpotifyNowPlayingDO",
      }),
    },
    exports: {
      VisitorCounterDO: exports.durableObject({
        storage: "sqlite",
      }),
      SpotifyNowPlayingDO: exports.durableObject({
        storage: "sqlite",
      }),
    },
  },
});
