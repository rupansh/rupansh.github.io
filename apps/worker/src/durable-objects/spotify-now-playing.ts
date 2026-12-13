import { DurableObject } from "cloudflare:workers";
import type { NowPlayingEvent, NowPlayingSnapshot, NowPlayingTrack } from "@portfolio/shared";
import type { Env } from "../env.ts";

const MIN_PLAY_DURATION_FOR_CACHE_MS = 30_000;
const IDLE_REPOLL_MS = 60_000;
const ACTIVE_VISITOR_WINDOW_MS = 60_000;
const SONG_END_GRACE_MS = 2_500;
const TRACK_END_RETRY_MS = 5_000;

/** Concrete upstream Spotify rate-limit guardrails. */
const MIN_UPSTREAM_INTERVAL_MS = 10_000;
const RATE_WINDOW_MS = 5 * 60 * 1000;
const MAX_UPSTREAM_CALLS_PER_WINDOW = 18;

const SNAPSHOT_STORAGE_KEY = "now_playing_snapshot";
const TOKEN_STORAGE_KEY = "spotify_access_token";
const REFRESH_STATE_KEY = "spotify_refresh_state_v1";

const TEXT_ENCODER = new TextEncoder();

interface StoredToken {
  accessToken: string;
  expiresAt: number;
}

interface StoredRefreshState {
  seedHash: string;
  refreshToken: string;
  invalidated: boolean;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", TEXT_ENCODER.encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

interface SpotifyApiResponse {
  is_playing?: boolean;
  progress_ms?: number | null;
  item?: {
    id: string;
    name: string;
    duration_ms: number;
    artists?: Array<{ name: string }>;
    album?: {
      name: string;
      images?: Array<{ url: string; width?: number }>;
    };
    external_urls?: { spotify?: string };
  } | null;
}

function idleSnapshot(now: number, lastTrack: NowPlayingTrack | null = null): NowPlayingSnapshot {
  return {
    isPlaying: false,
    track: lastTrack,
    fetchedAt: now,
    expiresAt: null,
  };
}

export class SpotifyNowPlayingDO extends DurableObject<Env> {
  private snapshotCache: NowPlayingSnapshot | null = null;
  private lastVisitorActivityAt = 0;
  private lastUpstreamCallAt = 0;
  private upstreamCallTimestamps: number[] = [];
  private retryAfterUntil = 0;
  private fetchInFlight: Promise<void> | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Answer client heartbeat pings at the edge without waking the DO from hibernation.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  private hasActiveAudience(now: number): boolean {
    return (
      this.ctx.getWebSockets().length > 0 ||
      now - this.lastVisitorActivityAt < ACTIVE_VISITOR_WINDOW_MS
    );
  }

  private async getSnapshot(): Promise<NowPlayingSnapshot> {
    if (this.snapshotCache) {
      return this.snapshotCache;
    }
    const stored = await this.ctx.storage.get<NowPlayingSnapshot>(SNAPSHOT_STORAGE_KEY);
    this.snapshotCache = stored ?? idleSnapshot(0);
    return this.snapshotCache;
  }

  private broadcastSnapshot(snapshot: NowPlayingSnapshot): void {
    const payload: NowPlayingEvent = { type: "now_playing", data: snapshot };
    const serialized = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(serialized);
      } catch {
        // Socket closed; cleaned up in webSocketClose/webSocketError.
      }
    }
  }

  private async saveAndBroadcast(snapshot: NowPlayingSnapshot): Promise<void> {
    this.snapshotCache = snapshot;
    await this.ctx.storage.put(SNAPSHOT_STORAGE_KEY, snapshot);
    this.broadcastSnapshot(snapshot);
  }

  private isSnapshotValid(snapshot: NowPlayingSnapshot, now: number): boolean {
    if (!snapshot.isPlaying || !snapshot.track || snapshot.expiresAt === null) {
      return false;
    }
    return now < snapshot.expiresAt;
  }

  private nextAllowedUpstreamTime(now: number): number {
    this.upstreamCallTimestamps = this.upstreamCallTimestamps.filter(
      (ts) => now - ts < RATE_WINDOW_MS,
    );

    let earliest = now;
    if (this.retryAfterUntil > earliest) {
      earliest = this.retryAfterUntil;
    }
    if (this.lastUpstreamCallAt + MIN_UPSTREAM_INTERVAL_MS > earliest) {
      earliest = this.lastUpstreamCallAt + MIN_UPSTREAM_INTERVAL_MS;
    }
    if (this.upstreamCallTimestamps.length >= MAX_UPSTREAM_CALLS_PER_WINDOW) {
      const oldest = this.upstreamCallTimestamps[0];
      if (oldest !== undefined && oldest + RATE_WINDOW_MS > earliest) {
        earliest = oldest + RATE_WINDOW_MS;
      }
    }
    return earliest;
  }

  private async scheduleAlarmAt(targetEpochMs: number, force = false): Promise<void> {
    const now = Date.now();
    const safeTarget = Math.max(targetEpochMs, now + 500);
    if (!force) {
      const existing = await this.ctx.storage.getAlarm();
      // Ignore already-due/past alarms (e.g. the currently executing alarm).
      if (existing !== null && existing > now && existing <= safeTarget) {
        return;
      }
    }
    await this.ctx.storage.setAlarm(safeTarget);
  }

  private async getAccessToken(now: number): Promise<string | null> {
    const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REFRESH_TOKEN } = this.env;
    if (!SPOTIFY_CLIENT_ID || !SPOTIFY_CLIENT_SECRET || !SPOTIFY_REFRESH_TOKEN) {
      return null;
    }

    const seedHash = await sha256Hex(SPOTIFY_REFRESH_TOKEN);
    let refreshState = await this.ctx.storage.get<StoredRefreshState>(REFRESH_STATE_KEY);

    if (!refreshState || refreshState.seedHash !== seedHash) {
      // New or updated SPOTIFY_REFRESH_TOKEN secret deployed; reset rotation and invalidation state.
      refreshState = {
        seedHash,
        refreshToken: SPOTIFY_REFRESH_TOKEN,
        invalidated: false,
      };
      await Promise.all([
        this.ctx.storage.put(REFRESH_STATE_KEY, refreshState),
        this.ctx.storage.delete(TOKEN_STORAGE_KEY),
      ]);
    }

    if (refreshState.invalidated) {
      return null;
    }

    const stored = await this.ctx.storage.get<StoredToken>(TOKEN_STORAGE_KEY);
    if (stored && stored.expiresAt - 60_000 > now) {
      return stored.accessToken;
    }

    const basicAuth = btoa(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`);
    const response = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshState.refreshToken,
      }),
    });

    if (response.status === 429) {
      const retrySeconds = Number(response.headers.get("Retry-After") ?? "30");
      this.retryAfterUntil = now + Math.max(retrySeconds, 15) * 1000;
      return null;
    }

    if (response.status === 400) {
      const errBody = (await response.json().catch(() => null)) as { error?: string } | null;
      if (errBody?.error === "invalid_grant") {
        await Promise.all([
          this.ctx.storage.put(REFRESH_STATE_KEY, {
            ...refreshState,
            invalidated: true,
          } satisfies StoredRefreshState),
          this.ctx.storage.delete(TOKEN_STORAGE_KEY),
        ]);
        const current = await this.getSnapshot();
        if (current.isPlaying) {
          await this.saveAndBroadcast(idleSnapshot(now, current.track));
        }
      }
      return null;
    }

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as {
      access_token?: string;
      expires_in?: number;
      refresh_token?: string;
    };
    if (!data.access_token) {
      return null;
    }

    const token: StoredToken = {
      accessToken: data.access_token,
      expiresAt: now + (data.expires_in ?? 3600) * 1000,
    };

    const writes: Promise<unknown>[] = [this.ctx.storage.put(TOKEN_STORAGE_KEY, token)];
    if (data.refresh_token && data.refresh_token !== refreshState.refreshToken) {
      writes.push(
        this.ctx.storage.put(REFRESH_STATE_KEY, {
          seedHash,
          refreshToken: data.refresh_token,
          invalidated: false,
        } satisfies StoredRefreshState),
      );
    }
    await Promise.all(writes);

    return token.accessToken;
  }

  private async pollSpotify(): Promise<void> {
    if (this.fetchInFlight) {
      return this.fetchInFlight;
    }
    this.fetchInFlight = this.executePoll().finally(() => {
      this.fetchInFlight = null;
    });
    return this.fetchInFlight;
  }

  private async executePoll(): Promise<void> {
    const now = Date.now();
    if (!this.hasActiveAudience(now)) {
      return;
    }

    const allowedAt = this.nextAllowedUpstreamTime(now);
    if (allowedAt > now) {
      await this.scheduleAlarmAt(allowedAt);
      return;
    }

    const token = await this.getAccessToken(now);
    if (!token) {
      // Avoid tight loops when secrets are unconfigured, invalidated, or rate-limited.
      this.lastUpstreamCallAt = now;
      if (this.retryAfterUntil > now) {
        await this.scheduleAlarmAt(this.retryAfterUntil);
      }
      return;
    }

    this.lastUpstreamCallAt = now;
    this.upstreamCallTimestamps.push(now);

    const response = await fetch("https://api.spotify.com/v1/me/player/currently-playing", {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.status === 401) {
      await this.ctx.storage.delete(TOKEN_STORAGE_KEY);
      if (this.ctx.getWebSockets().length > 0) {
        await this.scheduleAlarmAt(now + MIN_UPSTREAM_INTERVAL_MS);
      }
      return;
    }

    if (response.status === 429) {
      const retrySeconds = Number(response.headers.get("Retry-After") ?? "30");
      const retryMs = Math.max(retrySeconds, 15) * 1000;
      this.retryAfterUntil = now + retryMs;
      await this.scheduleAlarmAt(this.retryAfterUntil);
      return;
    }

    if (response.status === 204 || !response.ok) {
      const current = await this.getSnapshot();
      await this.saveAndBroadcast(idleSnapshot(now, current.track));
      if (this.ctx.getWebSockets().length > 0) {
        await this.scheduleAlarmAt(now + IDLE_REPOLL_MS, true);
      }
      return;
    }

    const body = (await response.json()) as SpotifyApiResponse;
    if (!body.is_playing || !body.item) {
      const current = await this.getSnapshot();
      await this.saveAndBroadcast(idleSnapshot(now, current.track));
      if (this.ctx.getWebSockets().length > 0) {
        await this.scheduleAlarmAt(now + IDLE_REPOLL_MS, true);
      }
      return;
    }

    const progressMs = body.progress_ms ?? 0;
    const durationMs = body.item.duration_ms ?? 0;

    // Rule: cache only when song has been playing for >30s; keep showing the last
    // playing track while waiting so the widget never flashes empty between songs.
    if (progressMs < MIN_PLAY_DURATION_FOR_CACHE_MS) {
      const waitMs = Math.max(
        MIN_PLAY_DURATION_FOR_CACHE_MS - progressMs + 1_500,
        MIN_UPSTREAM_INTERVAL_MS,
      );
      await this.scheduleAlarmAt(now + waitMs, true);
      return;
    }

    const remainingMs = Math.max(durationMs - progressMs, TRACK_END_RETRY_MS);
    const expiresAt = now + remainingMs;
    const images = body.item.album?.images ?? [];
    // Prefer medium album art (~300px) to keep payload/image bandwidth lean.
    const albumArtUrl = images[1]?.url ?? images[0]?.url ?? null;

    const track: NowPlayingTrack = {
      id: body.item.id,
      name: body.item.name,
      artists: (body.item.artists ?? []).map((a) => a.name),
      album: body.item.album?.name ?? "",
      albumArtUrl,
      trackUrl: body.item.external_urls?.spotify ?? null,
      durationMs,
      progressMs,
    };

    await this.saveAndBroadcast({
      isPlaying: true,
      track,
      fetchedAt: now,
      expiresAt,
    });

    // Re-poll right after song finishes (if anyone is still visiting when alarm fires).
    await this.scheduleAlarmAt(expiresAt + SONG_END_GRACE_MS, true);
  }

  private async ensureFreshForVisitor(): Promise<NowPlayingSnapshot> {
    const now = Date.now();
    this.lastVisitorActivityAt = now;

    const snapshot = await this.getSnapshot();
    if (!this.isSnapshotValid(snapshot, now)) {
      const allowedAt = this.nextAllowedUpstreamTime(now);
      if (allowedAt <= now) {
        this.ctx.waitUntil(this.pollSpotify());
      } else {
        await this.scheduleAlarmAt(allowedAt);
      }
    } else if (snapshot.expiresAt !== null) {
      await this.scheduleAlarmAt(snapshot.expiresAt + SONG_END_GRACE_MS);
    }

    return snapshot;
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
      this.ctx.acceptWebSocket(server);

      const snapshot = await this.ensureFreshForVisitor();
      const event: NowPlayingEvent = { type: "now_playing", data: snapshot };
      try {
        server.send(JSON.stringify(event));
      } catch {
        // Ignore immediate disconnect.
      }

      return new Response(null, { status: 101, webSocket: client });
    }

    const snapshot = await this.ensureFreshForVisitor();
    return Response.json(snapshot);
  }

  override async alarm(): Promise<void> {
    const now = Date.now();
    // Never hit Spotify when no one is visiting the website.
    if (!this.hasActiveAudience(now)) {
      return;
    }

    const snapshot = await this.getSnapshot();
    if (this.isSnapshotValid(snapshot, now) && snapshot.expiresAt !== null) {
      await this.scheduleAlarmAt(snapshot.expiresAt + SONG_END_GRACE_MS);
      return;
    }

    await this.pollSpotify();
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (message === "ping") {
      this.lastVisitorActivityAt = Date.now();
      ws.send("pong");
    }
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    try {
      ws.close();
    } catch {
      // Already closed.
    }
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    try {
      ws.close();
    } catch {
      // Already closed.
    }
  }
}
