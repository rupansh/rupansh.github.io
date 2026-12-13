import {
  type HashnodePostDetail,
  type HashnodePostSummary,
  type NowPlayingEvent,
  type NowPlayingSnapshot,
  parseHashnodeRss,
  toHashnodeSummary,
  type VisitorCountEvent,
  type VisitorCountSnapshot,
} from "@portfolio/shared";

const WORKER_URL =
  (import.meta.env.VITE_WORKER_URL as string | undefined)?.replace(/\/+$/, "") ?? "";
export const HASHNODE_HOST =
  (import.meta.env.VITE_HASHNODE_HOST as string | undefined) ?? "rupansh.hashnode.dev";

const VISITOR_STORAGE_KEY = "magi_visitor_snapshot";
const SPOTIFY_STORAGE_KEY = "magi_spotify_snapshot";
const VISITOR_HIT_KEY = "magi_visitor_hit_sent";

function toWsUrl(httpBase: string, path: string): string {
  const url = new URL(path, httpBase);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}

export function getCachedVisitorSnapshot(): VisitorCountSnapshot | null {
  try {
    const raw = sessionStorage.getItem(VISITOR_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as VisitorCountSnapshot) : null;
  } catch {
    return null;
  }
}

export function getCachedNowPlaying(): NowPlayingSnapshot | null {
  try {
    const raw = sessionStorage.getItem(SPOTIFY_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as NowPlayingSnapshot) : null;
  } catch {
    return null;
  }
}

const WS_HEARTBEAT_INTERVAL_MS = 30_000;
const WS_PONG_TIMEOUT_MS = 8_000;
const WS_RECONNECT_INITIAL_MS = 1_500;
const WS_RECONNECT_MAX_MS = 15_000;

function connectResilientSocket(path: string, onMessage: (raw: string) => void): () => void {
  let closed = false;
  let ws: WebSocket | null = null;
  let reconnectTimer: number | undefined;
  let heartbeatTimer: number | undefined;
  let pongTimer: number | undefined;
  let reconnectDelay = WS_RECONNECT_INITIAL_MS;

  const clearTimers = () => {
    if (reconnectTimer !== undefined) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
    }
    if (heartbeatTimer !== undefined) {
      window.clearInterval(heartbeatTimer);
      heartbeatTimer = undefined;
    }
    if (pongTimer !== undefined) {
      window.clearTimeout(pongTimer);
      pongTimer = undefined;
    }
  };

  const scheduleReconnect = () => {
    if (closed || reconnectTimer !== undefined) return;
    const delay = reconnectDelay;
    reconnectDelay = Math.min(reconnectDelay * 2, WS_RECONNECT_MAX_MS);
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = undefined;
      connect();
    }, delay);
  };

  const connect = () => {
    if (closed) return;
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    try {
      const socket = new WebSocket(toWsUrl(WORKER_URL, path));
      ws = socket;

      socket.addEventListener("open", () => {
        if (closed || ws !== socket) return;
        reconnectDelay = WS_RECONNECT_INITIAL_MS;
        heartbeatTimer = window.setInterval(() => {
          if (socket.readyState !== WebSocket.OPEN) return;
          try {
            socket.send("ping");
            if (pongTimer !== undefined) window.clearTimeout(pongTimer);
            pongTimer = window.setTimeout(() => {
              // Connection went silently stale; force close to trigger immediate reconnect.
              socket.close();
            }, WS_PONG_TIMEOUT_MS);
          } catch {
            socket.close();
          }
        }, WS_HEARTBEAT_INTERVAL_MS);
      });

      socket.addEventListener("message", (event) => {
        const raw = String(event.data);
        if (raw === "pong") {
          if (pongTimer !== undefined) {
            window.clearTimeout(pongTimer);
            pongTimer = undefined;
          }
          return;
        }
        onMessage(raw);
      });

      socket.addEventListener("close", () => {
        if (ws === socket) {
          ws = null;
        }
        if (heartbeatTimer !== undefined) {
          window.clearInterval(heartbeatTimer);
          heartbeatTimer = undefined;
        }
        if (pongTimer !== undefined) {
          window.clearTimeout(pongTimer);
          pongTimer = undefined;
        }
        if (!closed) {
          scheduleReconnect();
        }
      });

      socket.addEventListener("error", () => {
        socket.close();
      });
    } catch {
      scheduleReconnect();
    }
  };

  const handleWake = () => {
    if (closed || document.visibilityState === "hidden") return;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      reconnectDelay = WS_RECONNECT_INITIAL_MS;
      if (reconnectTimer !== undefined) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = undefined;
      }
      connect();
    } else {
      try {
        ws.send("ping");
      } catch {
        ws.close();
      }
    }
  };

  document.addEventListener("visibilitychange", handleWake);
  window.addEventListener("online", handleWake);
  connect();

  return () => {
    closed = true;
    clearTimers();
    document.removeEventListener("visibilitychange", handleWake);
    window.removeEventListener("online", handleWake);
    ws?.close();
    ws = null;
  };
}

/**
 * Fires a non-blocking visit hit once per browser session and subscribes to live
 * Durable Object visitor updates over WebSocket.
 */
export function subscribeVisitors(onUpdate: (snapshot: VisitorCountSnapshot) => void): () => void {
  if (!WORKER_URL) {
    return () => {};
  }

  let closed = false;

  if (!sessionStorage.getItem(VISITOR_HIT_KEY)) {
    sessionStorage.setItem(VISITOR_HIT_KEY, "1");
    void fetch(`${WORKER_URL}/api/visitors/hit`, {
      method: "POST",
      keepalive: true,
    })
      .then((res) => (res.ok ? (res.json() as Promise<VisitorCountSnapshot>) : null))
      .then((snap) => {
        if (!snap || closed) return;
        sessionStorage.setItem(VISITOR_STORAGE_KEY, JSON.stringify(snap));
        onUpdate(snap);
      })
      .catch(() => {
        // Non-blocking: ignore offline/dev worker absence.
      });
  }

  const disconnect = connectResilientSocket("/api/visitors/ws", (raw) => {
    try {
      const parsed = JSON.parse(raw) as VisitorCountEvent;
      if (parsed.type === "visitor_count") {
        sessionStorage.setItem(VISITOR_STORAGE_KEY, JSON.stringify(parsed.data));
        onUpdate(parsed.data);
      }
    } catch {
      // Ignore malformed frames.
    }
  });

  return () => {
    closed = true;
    disconnect();
  };
}

/**
 * Subscribes to live Spotify now-playing events from SpotifyNowPlayingDO.
 */
export function subscribeNowPlaying(onUpdate: (snapshot: NowPlayingSnapshot) => void): () => void {
  if (!WORKER_URL) {
    return () => {};
  }

  return connectResilientSocket("/api/spotify/ws", (raw) => {
    try {
      const parsed = JSON.parse(raw) as NowPlayingEvent;
      if (parsed.type === "now_playing") {
        sessionStorage.setItem(SPOTIFY_STORAGE_KEY, JSON.stringify(parsed.data));
        onUpdate(parsed.data);
      }
    } catch {
      // Ignore non-JSON frames.
    }
  });
}

let rssCachePromise: Promise<HashnodePostDetail[]> | null = null;

async function fetchRssFallback(): Promise<HashnodePostDetail[]> {
  if (!rssCachePromise) {
    rssCachePromise = fetch("/_hashnode/rss.xml", {
      headers: { Accept: "application/rss+xml, application/xml, text/xml" },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`RSS proxy unavailable (${res.status})`);
        const xml = await res.text();
        if (!xml.includes("<rss") && !xml.includes("<item")) {
          throw new Error("Invalid RSS feed response");
        }
        return parseHashnodeRss(xml);
      })
      .catch((err: unknown) => {
        rssCachePromise = null;
        throw err;
      });
  }
  return rssCachePromise;
}

export async function fetchBlogPosts(): Promise<HashnodePostSummary[]> {
  if (WORKER_URL) {
    try {
      const res = await fetch(`${WORKER_URL}/api/blog/posts`);
      if (res.ok) {
        const data = (await res.json()) as { posts: HashnodePostSummary[] };
        return data.posts;
      }
    } catch {
      // Fall back to local dev RSS proxy when worker is unavailable.
    }
  }

  const posts = await fetchRssFallback();
  return posts.map(toHashnodeSummary);
}

export async function fetchBlogPost(slug: string): Promise<HashnodePostDetail | null> {
  if (WORKER_URL) {
    try {
      const res = await fetch(`${WORKER_URL}/api/blog/posts/${encodeURIComponent(slug)}`);
      if (res.ok) {
        const data = (await res.json()) as { post: HashnodePostDetail };
        return data.post;
      }
    } catch {
      // Fall back to local dev RSS proxy.
    }
  }

  const posts = await fetchRssFallback();
  return posts.find((p) => p.slug === slug) ?? null;
}
