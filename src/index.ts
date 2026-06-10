// import { Hono } from "hono";
// import { cors } from "hono/cors";
// import { drizzle } from "drizzle-orm/d1";
// import { activeBackends } from "./db/schema"; // Adjust path to where your schema is located
// import { HonoEnv } from "./types"; // Adjust path to where your types are located

// const app = new Hono<HonoEnv>();

// // Allow the Vite frontend to fetch from this worker
// app.use("/*", cors());

// // Upsert a backend server registration
// app.put("/api/backends", async (c) => {
//   const db = drizzle(c.env.stefie_db);
//   const body = await c.req.json();

//   const { id, name, username, tunnelUrl } = body;

//   if (!id || !name || !username || !tunnelUrl) {
//     return c.json({ error: "Missing required fields" }, 400);
//   }

//   // Insert new backend or update the tunnelUrl and updatedAt if the username already exists
//   await db
//     .insert(activeBackends)
//     .values({
//       id,
//       name,
//       username,
//       tunnelUrl,
//       updatedAt: new Date(),
//     })
//     .onConflictDoUpdate({
//       target: activeBackends.username,
//       set: {
//         tunnelUrl,
//         name,
//         updatedAt: new Date(),
//       },
//     });

//   return c.json({ success: true, message: "Backend registered successfully" });
// });

// // Retrieve all active backends
// app.get("/api/backends", async (c) => {
//   const db = drizzle(c.env.stefie_db);

//   // Optionally, you can add a WHERE clause here to filter out backends that haven't updated in X minutes
//   const servers = await db.select().from(activeBackends);

//   return c.json({ servers });
// });

// export default app;

import { Hono } from "hono";
import { HonoEnv } from "./types";

export { BackendRegistry } from "./do/BackendRegistry";

const app = new Hono<HonoEnv>();

// Handle CORS preflight
app.options("/*", (c) => {
  return new Response(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
});

app.all("/api/backends", async (c) => {
  const id = c.env.REGISTRY.idFromName("GLOBAL_REGISTRY");
  const stub = c.env.REGISTRY.get(id);
  return stub.fetch(c.req.raw);
});

app.all("/ws", async (c) => {
  const id = c.env.REGISTRY.idFromName("GLOBAL_REGISTRY");
  const stub = c.env.REGISTRY.get(id);
  return stub.fetch(c.req.raw);
});

export default app;
