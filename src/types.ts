export interface StefieSecrets {
  LIVEKIT_URL: string;                                                                                                                                                              
  LIVEKIT_API_KEY: string;                                                                                                                                                    
  LIVEKIT_API_SECRET: string;                                                                                                                                               
  ASSEMBLYAI_API_KEY: string;                                                                                                                                              
  NGROK_AUTH_TOKEN: string;
}
export interface Env {
  stefie_db: D1Database;
  REGISTRY: DurableObjectNamespace;
  ASSETS: Fetcher;
  LIVEKIT_URL: string;                                                                                                                                                              
  LIVEKIT_API_KEY: string;                                                                                                                                                    
  LIVEKIT_API_SECRET: string;                                                                                                                                               
  ASSEMBLYAI_API_KEY: string;                                                                                                                                              
  NGROK_AUTH_TOKEN: string;
  STEFIE_BOOT_TOKEN: string;
}

export type HonoEnv = {
  Bindings: Env;
  //   Variables: {
  //     user: User;
  //     session: Session;
  //   };
};
