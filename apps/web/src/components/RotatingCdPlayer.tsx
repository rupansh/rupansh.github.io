import { createSignal, onCleanup, onMount, Show } from "solid-js";
import type { NowPlayingSnapshot } from "@portfolio/shared";
import { getCachedNowPlaying, subscribeNowPlaying } from "../lib/worker-client.ts";

export function RotatingCdPlayer() {
  const [nowPlaying, setNowPlaying] = createSignal<NowPlayingSnapshot | null>(
    getCachedNowPlaying(),
  );

  onMount(() => {
    const unsubscribe = subscribeNowPlaying((snap) => {
      setNowPlaying(snap);
    });
    onCleanup(unsubscribe);
  });

  const isSpinning = () => Boolean(nowPlaying()?.isPlaying && nowPlaying()?.track);
  const track = () => nowPlaying()?.track ?? null;
  const statusLabel = () => {
    if (isSpinning()) return "NOW SPINNING";
    return track() ? "LAST PLAYED" : "DECK IDLE";
  };

  return (
    <div class="cd-widget">
      <div
        class="cd-widget__disc"
        classList={{ "cd-widget__disc--spinning": isSpinning() }}
        aria-hidden="true"
      >
        <Show when={track()?.albumArtUrl}>
          {(artUrl) => <img src={artUrl()} alt="" loading="lazy" decoding="async" />}
        </Show>
      </div>
      <div class="cd-widget__meta">
        <span class="cd-widget__status">{statusLabel()}</span>
        <Show when={track()} fallback={<span class="cd-widget__title">NO DISC SIGNAL</span>}>
          {(t) => (
            <Show
              when={t().trackUrl}
              fallback={
                <span class="cd-widget__title" title={`${t().name} — ${t().artists.join(", ")}`}>
                  {t().name} — {t().artists.join(", ")}
                </span>
              }
            >
              {(url) => (
                <a
                  class="cd-widget__title"
                  href={url()}
                  target="_blank"
                  rel="noreferrer"
                  title={`${t().name} — ${t().artists.join(", ")}`}
                >
                  {t().name} — {t().artists.join(", ")}
                </a>
              )}
            </Show>
          )}
        </Show>
      </div>
    </div>
  );
}
