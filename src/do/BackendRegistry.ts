import { DurableObject } from "cloudflare:workers";
import { HonoEnv } from "../types";

interface ActiveBackend {
  id: string;
  name: string;
  username: string;
  tunnelUrl: string;
  updatedAt: number;
}

export class BackendRegistry extends DurableObject<HonoEnv["Bindings"]> {
  private sessions: Set<WebSocket> = new Set();
  private backends: Map<string, ActiveBackend> = new Map();

  constructor(ctx: DurableObjectState, env: HonoEnv["Bindings"]) {
    super(ctx, env);

    this.ctx.blockConcurrencyWhile(async () => {
      try {
        const stored =
          await this.ctx.storage.get<Map<string, ActiveBackend>>("backends");
        if (stored) {
          this.backends = stored;
        }
      } catch (error) {
        console.error("[DEBUG] Failed to load stored backends:", error);
      }
    });
  }

  async fetch(request: Request) {
    const url = new URL(request.url);

    // ============================================================
    // HANDLE NEW WEBSOCKET CONNECTIONS
    // ============================================================
    if (url.pathname === "/ws") {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected Upgrade: websocket", { status: 426 });
      }

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      server.accept();

      this.sessions.add(server);
      console.log(
        `[DEBUG] New WebSocket connection accepted. Total sessions: ${this.sessions.size}`,
      );

      // Send initial state
      server.send(
        JSON.stringify({
          type: "SYNC",
          data: Array.from(this.backends.values()),
        }),
      );

      server.addEventListener("close", () => {
        this.sessions.delete(server);
        console.log(
          `[DEBUG] WebSocket closed. Total sessions: ${this.sessions.size}`,
        );
      });

      server.addEventListener("error", (error) => {
        console.error("[DEBUG] WebSocket error:", error);
        this.sessions.delete(server);
      });

      return new Response(null, { status: 101, webSocket: client });
    }

    // ============================================================
    // HANDLE BACKEND REGISTRATION (PUT /api/backends)
    // ============================================================
    if (request.method === "PUT" && url.pathname === "/api/backends") {
      try {
        const body = (await request.json()) as ActiveBackend;

        body.updatedAt = Date.now();
        this.backends.set(body.username, body);

        await this.ctx.storage.put("backends", this.backends);
        console.log(
          `[DEBUG] Backend updated: ${body.username} at ${body.tunnelUrl}`,
        );

        const payload = JSON.stringify({
          type: "SYNC",
          data: Array.from(this.backends.values()),
        });

        for (const ws of this.sessions) {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(payload);
          } else {
            this.sessions.delete(ws);
          }
        }

        return new Response(JSON.stringify({ success: true }), {
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          },
        });
      } catch (error) {
        console.error("[DEBUG] Failed to process backend registration:", error);
        return new Response(
          JSON.stringify({ error: "Internal Server Error" }),
          {
            status: 500,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
    }

    return new Response("Not found", { status: 404 });
  }
}
