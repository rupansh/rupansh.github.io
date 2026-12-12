export interface VisitorCountSnapshot {
  total: number;
  active: number;
  updatedAt: number;
}

export interface VisitorCountEvent {
  type: "visitor_count";
  data: VisitorCountSnapshot;
}

export interface NowPlayingTrack {
  id: string;
  name: string;
  artists: string[];
  album: string;
  albumArtUrl: string | null;
  trackUrl: string | null;
  durationMs: number;
  progressMs: number;
}

export interface NowPlayingSnapshot {
  isPlaying: boolean;
  track: NowPlayingTrack | null;
  fetchedAt: number;
  /** Epoch ms when the cached track is expected to finish (null if nothing playing). */
  expiresAt: number | null;
}

export interface NowPlayingEvent {
  type: "now_playing";
  data: NowPlayingSnapshot;
}

export type LiveStreamEvent = VisitorCountEvent | NowPlayingEvent;

export interface HashnodePostSummary {
  id: string;
  slug: string;
  title: string;
  brief: string;
  publishedAt: string;
  readTimeInMinutes: number;
  url: string;
  coverImageUrl: string | null;
  tags: string[];
}

export interface HashnodePostDetail extends HashnodePostSummary {
  contentHtml: string;
}
