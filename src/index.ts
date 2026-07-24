import { Hono } from "hono";
import { HonoEnv } from "./types";

export { BackendRegistry } from "./do/BackendRegistry";

const app = new Hono<HonoEnv>();

// You can keep the CORS preflight if you still have REST endpoints,
// but WebSockets do not strictly rely on CORS preflight headers.
app.options("/*", (c) => {
  return new Response(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
});

app.post("/config", async (c) => {                                                                                                                                                               
       const { token } = await c.req.json();                                                                                                                                                    
       if (!token || token !== c.env.STEFIE_BOOT_TOKEN) {                                                                                                                   
         return c.json({ error: "unauthorized" }, 401);                                                                                                                                               
       }                                                                                                                                                                                              
       return c.json({                                                                                                                                                                                
         LIVEKIT_URL: c.env.LIVEKIT_URL,                                                                                                                                                              
         LIVEKIT_API_KEY: c.env.LIVEKIT_API_KEY,                                                                                                                                                      
         LIVEKIT_API_SECRET: c.env.LIVEKIT_API_SECRET,                                                                                                                                                
         ASSEMBLYAI_API_KEY: c.env.ASSEMBLYAI_API_KEY,                                                                                                                                                
         NGROK_AUTH_TOKEN: c.env.NGROK_AUTH_TOKEN,                                                                                                                                                    
       });                                                                                                                                                                                            
});  

// Wildcard route to catch both /ws/client and /ws/backend
app.all("/ws/*", async (c) => {
  const id = c.env.REGISTRY.idFromName("GLOBAL_REGISTRY");
  const stub = c.env.REGISTRY.get(id);

  return stub.fetch(c.req.raw);
});

export default app;
