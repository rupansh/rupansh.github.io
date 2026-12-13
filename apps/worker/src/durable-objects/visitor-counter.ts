import { DurableObject } from "cloudflare:workers";
import type { VisitorCountEvent, VisitorCountSnapshot } from "@portfolio/shared";
import type { Env } from "../env.ts";
import {
  addHash64,
  createRegisters,
  estimateCardinality,
  extractVisitorFingerprint,
  hashVisitorKey,
  HLL_REGISTERS,
} from "./hyperloglog.ts";

const HLL_REGISTERS_KEY = "visitor_hll_v1";
const HLL_SALT_KEY = "visitor_hll_salt_v1";

interface CounterState {
  registers: Uint8Array;
  salt: Uint8Array;
  total: number;
}

export class VisitorCounterDO extends DurableObject<Env> {
  private stateCache: CounterState | null = null;
  private loadingPromise: Promise<CounterState> | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  private async loadState(): Promise<CounterState> {
    if (this.stateCache) {
      return this.stateCache;
    }
    if (!this.loadingPromise) {
      this.loadingPromise = (async () => {
        const [storedRegisters, storedSalt] = await Promise.all([
          this.ctx.storage.get<Uint8Array | ArrayBuffer>(HLL_REGISTERS_KEY),
          this.ctx.storage.get<Uint8Array | ArrayBuffer>(HLL_SALT_KEY),
        ]);

        let registers: Uint8Array;
        if (storedRegisters instanceof Uint8Array && storedRegisters.byteLength === HLL_REGISTERS) {
          registers = storedRegisters;
        } else if (
          storedRegisters instanceof ArrayBuffer &&
          storedRegisters.byteLength === HLL_REGISTERS
        ) {
          registers = new Uint8Array(storedRegisters);
        } else {
          registers = createRegisters();
        }

        let salt: Uint8Array;
        if (storedSalt instanceof Uint8Array && storedSalt.byteLength === 16) {
          salt = storedSalt;
        } else if (storedSalt instanceof ArrayBuffer && storedSalt.byteLength === 16) {
          salt = new Uint8Array(storedSalt);
        } else {
          salt = new Uint8Array(16);
          crypto.getRandomValues(salt);
          await this.ctx.storage.put(HLL_SALT_KEY, salt);
        }

        const state: CounterState = {
          registers,
          salt,
          total: estimateCardinality(registers),
        };
        this.stateCache = state;
        this.loadingPromise = null;
        return state;
      })().catch((err: unknown) => {
        this.loadingPromise = null;
        throw err;
      });
    }
    return this.loadingPromise;
  }

  private async makeSnapshot(): Promise<VisitorCountSnapshot> {
    const state = await this.loadState();
    return {
      total: state.total,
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
      const state = await this.loadState();
      const fingerprint = extractVisitorFingerprint(request);
      const hash = await hashVisitorKey(state.salt, fingerprint);

      let countChanged = false;
      if (addHash64(state.registers, hash)) {
        const nextTotal = estimateCardinality(state.registers);
        countChanged = nextTotal !== state.total;
        state.total = nextTotal;
        await this.ctx.storage.put(HLL_REGISTERS_KEY, state.registers);
      }

      const snapshot = countChanged ? await this.broadcast() : await this.makeSnapshot();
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
