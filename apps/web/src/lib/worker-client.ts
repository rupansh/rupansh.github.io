import type {
  HashnodePostDetail,
  HashnodePostSummary,
  NowPlayingEvent,
  NowPlayingSnapshot,
  VisitorCountEvent,
  VisitorCountSnapshot,
} from "@portfolio/shared";

const WORKER_URL =
  (import.meta.env.VITE_WORKER_URL as string | undefined)?.replace(/\/+$/, "") ?? "";
const HASHNODE_HOST =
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

/**
 * Fires a non-blocking visit hit once per browser session and subscribes to live
 * Durable Object visitor updates over WebSocket.
 */
export function subscribeVisitors(onUpdate: (snapshot: VisitorCountSnapshot) => void): () => void {
  if (!WORKER_URL) {
    return () => {};
  }

  let closed = false;
  let ws: WebSocket | null = null;
  let reconnectTimer: number | undefined;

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

  const connect = () => {
    if (closed) return;
    try {
      ws = new WebSocket(toWsUrl(WORKER_URL, "/api/visitors/ws"));
      ws.addEventListener("message", (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as VisitorCountEvent;
          if (parsed.type === "visitor_count") {
            sessionStorage.setItem(VISITOR_STORAGE_KEY, JSON.stringify(parsed.data));
            onUpdate(parsed.data);
          }
        } catch {
          // Ignore malformed or pong frames.
        }
      });
      ws.addEventListener("close", () => {
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 10_000);
        }
      });
    } catch {
      // Ignore connection errors when worker isn't running locally.
    }
  };

  connect();

  return () => {
    closed = true;
    if (reconnectTimer !== undefined) {
      window.clearTimeout(reconnectTimer);
    }
    ws?.close();
  };
}

/**
 * Subscribes to live Spotify now-playing events from SpotifyNowPlayingDO.
 */
export function subscribeNowPlaying(onUpdate: (snapshot: NowPlayingSnapshot) => void): () => void {
  if (!WORKER_URL) {
    return () => {};
  }

  let closed = false;
  let ws: WebSocket | null = null;
  let reconnectTimer: number | undefined;

  const connect = () => {
    if (closed) return;
    try {
      ws = new WebSocket(toWsUrl(WORKER_URL, "/api/spotify/ws"));
      ws.addEventListener("message", (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as NowPlayingEvent;
          if (parsed.type === "now_playing") {
            sessionStorage.setItem(SPOTIFY_STORAGE_KEY, JSON.stringify(parsed.data));
            onUpdate(parsed.data);
          }
        } catch {
          // Ignore non-JSON frames.
        }
      });
      ws.addEventListener("close", () => {
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 15_000);
        }
      });
    } catch {
      // Ignore when offline or worker disabled.
    }
  };

  connect();

  return () => {
    closed = true;
    if (reconnectTimer !== undefined) {
      window.clearTimeout(reconnectTimer);
    }
    ws?.close();
  };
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
      // Fall back to direct public Hashnode GraphQL API.
    }
  }

  const res = await fetch("https://gql.hashnode.com/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: `
        query ListPosts($host: String!) {
          publication(host: $host) {
            posts(first: 12) {
              edges {
                node {
                  id slug title brief publishedAt readTimeInMinutes url
                  coverImage { url }
                  tags { name }
                }
              }
            }
          }
        }
      `,
      variables: { host: HASHNODE_HOST },
    }),
  });
  if (!res.ok) throw new Error(`Failed to fetch blog posts (${res.status})`);
  const json = (await res.json()) as {
    data?: {
      publication?: {
        posts?: {
          edges?: Array<{
            node: {
              id: string;
              slug: string;
              title: string;
              brief: string;
              publishedAt: string;
              readTimeInMinutes: number;
              url: string;
              coverImage?: { url: string } | null;
              tags?: Array<{ name: string }>;
            };
          }>;
        };
      };
    };
  };
  return (json.data?.publication?.posts?.edges ?? []).map(({ node }) => ({
    id: node.id,
    slug: node.slug,
    title: node.title,
    brief: node.brief,
    publishedAt: node.publishedAt,
    readTimeInMinutes: node.readTimeInMinutes,
    url: node.url,
    coverImageUrl: node.coverImage?.url ?? null,
    tags: (node.tags ?? []).map((t) => t.name),
  }));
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
      // Fall back to direct Hashnode GraphQL API.
    }
  }

  const res = await fetch("https://gql.hashnode.com/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: `
        query GetPost($host: String!, $slug: String!) {
          publication(host: $host) {
            post(slug: $slug) {
              id slug title brief publishedAt readTimeInMinutes url
              coverImage { url }
              tags { name }
              content { html }
            }
          }
        }
      `,
      variables: { host: HASHNODE_HOST, slug },
    }),
  });
  if (!res.ok) throw new Error(`Failed to fetch post (${res.status})`);
  const json = (await res.json()) as {
    data?: {
      publication?: {
        post?: {
          id: string;
          slug: string;
          title: string;
          brief: string;
          publishedAt: string;
          readTimeInMinutes: number;
          url: string;
          coverImage?: { url: string } | null;
          tags?: Array<{ name: string }>;
          content?: { html: string };
        } | null;
      };
    };
  };
  const node = json.data?.publication?.post;
  if (!node) return null;
  return {
    id: node.id,
    slug: node.slug,
    title: node.title,
    brief: node.brief,
    publishedAt: node.publishedAt,
    readTimeInMinutes: node.readTimeInMinutes,
    url: node.url,
    coverImageUrl: node.coverImage?.url ?? null,
    tags: (node.tags ?? []).map((t) => t.name),
    contentHtml: node.content?.html ?? "",
  };
}
