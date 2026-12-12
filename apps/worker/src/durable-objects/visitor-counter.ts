import { DurableObject } from "cloudflare:workers";
import type { VisitorCountEvent, VisitorCountSnapshot } from "@portfolio/shared";
import type { Env } from "../env.ts";

const TOTAL_STORAGE_KEY = "visitor_total";
const HIT_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes per client fingerprint

export class VisitorCounterDO extends DurableObject<Env> {
  private totalCache: number | null = null;
  private recentHits = new Map<string, number>();

  private async getTotal(): Promise<number> {
    if (this.totalCache !== null) {
      return this.totalCache;
    }
    const stored = await this.ctx.storage.get<number>(TOTAL_STORAGE_KEY);
    this.totalCache = typeof stored === "number" ? stored : 0;
    return this.totalCache;
  }

  private pruneRecentHits(now: number): void {
    if (this.recentHits.size < 256) return;
    for (const [key, ts] of this.recentHits) {
      if (now - ts > HIT_COOLDOWN_MS) {
        this.recentHits.delete(key);
      }
    }
  }

  private async makeSnapshot(): Promise<VisitorCountSnapshot> {
    return {
      total: await this.getTotal(),
      active: this.ctx.getWebSockets().length,
      updatedAt: Date.now(),
    };
  }

  private async broadcast(): Promise<VisitorCountSnapshot> {
    const snapshot = await this.makeSnapshot();
    const payload: VisitorCountEvent = {
      type: "visitor_count",
      data: snapshot,
    };
    const serialized = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(serialized);
      } catch {
        // Closed socket will be cleaned up by webSocketClose/webSocketError.
      }
    }
    return snapshot;
  }

  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
      this.ctx.acceptWebSocket(server);

      const snapshot = await this.broadcast();
      // Ensure the newly connected socket definitely receives the current snapshot.
      try {
        const event: VisitorCountEvent = { type: "visitor_count", data: snapshot };
        server.send(JSON.stringify(event));
      } catch {
        // Ignore send errors on immediate disconnect.
      }

      return new Response(null, { status: 101, webSocket: client });
    }

    if (request.method === "POST" && url.pathname.endsWith("/hit")) {
      const now = Date.now();
      this.pruneRecentHits(now);

      const clientKey =
        request.headers.get("CF-Connecting-IP") ??
        request.headers.get("X-Visitor-Id") ??
        "anonymous";
      const lastSeen = this.recentHits.get(clientKey);
      let incremented = false;

      if (!lastSeen || now - lastSeen > HIT_COOLDOWN_MS) {
        const nextTotal = (await this.getTotal()) + 1;
        this.totalCache = nextTotal;
        await this.ctx.storage.put(TOTAL_STORAGE_KEY, nextTotal);
        this.recentHits.set(clientKey, now);
        incremented = true;
      }

      const snapshot = incremented ? await this.broadcast() : await this.makeSnapshot();
      return Response.json(snapshot);
    }

    const snapshot = await this.makeSnapshot();
    return Response.json(snapshot);
  }

  override async webSocketClose(): Promise<void> {
    await this.broadcast();
  }

  override async webSocketError(): Promise<void> {
    await this.broadcast();
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (message === "ping") {
      ws.send("pong");
    }
  }
}
