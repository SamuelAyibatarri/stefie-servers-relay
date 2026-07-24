import { DurableObject } from "cloudflare:workers";
import { HonoEnv } from "../types";

interface ActiveBackend {
  id: string;
  name: string;
  username: string;
  tunnelUrl: string;
  passkey: string;
  updatedAt: number;
}

export class BackendRegistry extends DurableObject<HonoEnv["Bindings"]> {
  private clientSessions: Set<WebSocket> = new Set();
  private backendSessions: Map<WebSocket, ActiveBackend> = new Map();

  constructor(ctx: DurableObjectState, env: HonoEnv["Bindings"]) {
    super(ctx, env);
  }

  async fetch(request: Request) {
    const url = new URL(request.url);

    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected Upgrade: websocket", { status: 426 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();

    // ============================================================
    // ROUTE 1: FRONTEND CLIENTS (Listeners)
    // ============================================================
    if (url.pathname === "/ws/client") {
      console.log("[DEBUG] New client connected to registry.");
      this.clientSessions.add(server);

      server.addEventListener("message", (event) => {
        try {
          const msg = JSON.parse(event.data as string);

          if (msg.type === "JOIN") {
            console.log("[DEBUG] Client sent JOIN. Broadcasting public directory.");
            this.sendStateToClient(server);
            return;
          }

          if (msg.type === "CONNECT") {
            const { id, passkey } = msg;
            console.log(`[DEBUG] Client attempting CONNECT to backend ID: ${id}`);
            
            const backends = Array.from(this.backendSessions.values());
            const targetBackend = backends.find((b) => b.id === id);

            if (!targetBackend) {
              console.log("[DEBUG] CONNECT failed. Backend not found.");
              server.send(JSON.stringify({ type: "ERROR", message: "Server not found." }));
              return;
            }

            if (targetBackend.passkey !== "" && passkey !== targetBackend.passkey) {
              console.log("[DEBUG] CONNECT failed. Invalid passkey provided.");
              server.send(JSON.stringify({ type: "ERROR", message: "Invalid passkey." }));
              return;
            }

            console.log(`[DEBUG] CONNECT successful. Sending tunnelUrl for backend ID: ${id}`);
            server.send(
              JSON.stringify({
                type: "CONNECT_SUCCESS",
                data: {
                  id: targetBackend.id,
                  tunnelUrl: targetBackend.tunnelUrl,
                },
              })
            );
            return;
          }
          
          console.log("[DEBUG] Unrecognised message type from client:", msg.type);
        } catch (error) {
          console.error("[DEBUG] Invalid message format from client:", error);
        }
      });

      const handleClientDisconnect = () => {
        console.log("[DEBUG] Client disconnected.");
        this.clientSessions.delete(server);
      };
      
      server.addEventListener("close", handleClientDisconnect);
      server.addEventListener("error", handleClientDisconnect);

      return new Response(null, { status: 101, webSocket: client });
    }

    // ============================================================
    // ROUTE 2: BACKEND REGISTRATION (Publishers)
    // ============================================================
    if (url.pathname === "/ws/backend") {
      console.log("[DEBUG] Backend connection established.");

      server.addEventListener("message", (event) => {
        try {
          const msg = JSON.parse(event.data as string);

          if (msg.type === "REGISTER" && msg.data) {
            const backendData = msg.data as ActiveBackend;
            backendData.updatedAt = Date.now();

            this.backendSessions.set(server, backendData);
            console.log(
              `[DEBUG] Backend registered: ${backendData.username} (passkey ${backendData.passkey ? "set" : "open"})`
            );

            this.broadcastState();
          }
        } catch (error) {
          console.error("[DEBUG] Failed to parse backend message:", error);
        }
      });

      const handleBackendDisconnect = () => {
        if (this.backendSessions.has(server)) {
          const backend = this.backendSessions.get(server);
          console.log(`[DEBUG] Backend disconnected, removing: ${backend?.username}`);
          this.backendSessions.delete(server);
          this.broadcastState();
        }
      };

      server.addEventListener("close", handleBackendDisconnect);
      server.addEventListener("error", handleBackendDisconnect);

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response("Not found", { status: 404 });
  }

  private broadcastState() {
    const payload = JSON.stringify({
      type: "SYNC",
      data: this.sanitisedBackends(),
    });

    for (const ws of this.clientSessions) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      } else {
        this.clientSessions.delete(ws);
      }
    }
  }

  private sendStateToClient(ws: WebSocket) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: "SYNC",
          data: this.sanitisedBackends(),
        })
      );
    }
  }

  private sanitisedBackends(): Omit<ActiveBackend, "passkey" | "tunnelUrl">[] {
    return Array.from(this.backendSessions.values()).map(
      ({ passkey: _omitPasskey, tunnelUrl: _omitTunnel, ...rest }) => rest
    );
  }
}