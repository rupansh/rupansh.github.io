import type { Env } from "./env.ts";
import { fetchHashnodePostBySlug, fetchHashnodePosts } from "./hashnode.ts";

export { VisitorCounterDO } from "./durable-objects/visitor-counter.ts";
export { SpotifyNowPlayingDO } from "./durable-objects/spotify-now-playing.ts";

function getCorsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get("Origin");
  const allowed = env.ALLOWED_ORIGINS.split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  const allowOrigin = origin && allowed.includes(origin) ? origin : (allowed[0] ?? "*");
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Visitor-Id",
    Vary: "Origin",
  };
}

function withCors(response: Response, corsHeaders: Record<string, string>): Response {
  if (response.status === 101) {
    return response;
  }
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(corsHeaders)) {
    headers.set(k, v);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = getCorsHeaders(request, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === "/api/health") {
      return withCors(Response.json({ ok: true, service: "magi-worker" }), cors);
    }

    if (pathname.startsWith("/api/visitors")) {
      const id = env.VISITOR_COUNTER.idFromName("global");
      const stub = env.VISITOR_COUNTER.get(id);
      const response = await stub.fetch(request);
      return withCors(response, cors);
    }

    if (pathname.startsWith("/api/spotify")) {
      const id = env.SPOTIFY_NOW_PLAYING.idFromName("global");
      const stub = env.SPOTIFY_NOW_PLAYING.get(id);
      const response = await stub.fetch(request);
      return withCors(response, cors);
    }

    if (pathname === "/api/blog/posts") {
      try {
        const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? "12"), 1), 30);
        const posts = await fetchHashnodePosts(env.HASHNODE_HOST, limit);
        return withCors(
          Response.json(
            { posts },
            { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=600" } },
          ),
          cors,
        );
      } catch (err) {
        return withCors(Response.json({ error: (err as Error).message }, { status: 502 }), cors);
      }
    }

    if (pathname.startsWith("/api/blog/posts/")) {
      const slug = decodeURIComponent(pathname.slice("/api/blog/posts/".length));
      if (!slug) {
        return withCors(Response.json({ error: "Missing slug" }, { status: 400 }), cors);
      }
      try {
        const post = await fetchHashnodePostBySlug(env.HASHNODE_HOST, slug);
        if (!post) {
          return withCors(Response.json({ error: "Not found" }, { status: 404 }), cors);
        }
        return withCors(
          Response.json(
            { post },
            { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=600" } },
          ),
          cors,
        );
      } catch (err) {
        return withCors(Response.json({ error: (err as Error).message }, { status: 502 }), cors);
      }
    }

    return withCors(Response.json({ error: "Not found" }, { status: 404 }), cors);
  },
} satisfies ExportedHandler<Env>;
