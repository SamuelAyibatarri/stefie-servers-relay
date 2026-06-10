// import { user, session } from "./db/schema";
import { InferSelectModel } from "drizzle-orm";

// Database Types
// export type User = InferSelectModel<typeof user>;
// export type Session = InferSelectModel<typeof session>;

export interface Env {
  stefie_db: D1Database;
  REGISTRY: DurableObjectNamespace;
  //   BETTER_AUTH_SECRET: string;
  //   BETTER_AUTH_URL: string;
  ASSETS: Fetcher;
}

export type HonoEnv = {
  Bindings: Env;
  //   Variables: {
  //     user: User;
  //     session: Session;
  //   };
};
