import type { VisitorCounterDO } from "./durable-objects/visitor-counter.ts";
import type { SpotifyNowPlayingDO } from "./durable-objects/spotify-now-playing.ts";

export interface Env {
  VISITOR_COUNTER: DurableObjectNamespace<VisitorCounterDO>;
  SPOTIFY_NOW_PLAYING: DurableObjectNamespace<SpotifyNowPlayingDO>;
  ALLOWED_ORIGINS: string;
  HASHNODE_HOST: string;
  SPOTIFY_CLIENT_ID?: string;
  SPOTIFY_CLIENT_SECRET?: string;
  SPOTIFY_REFRESH_TOKEN?: string;
}
