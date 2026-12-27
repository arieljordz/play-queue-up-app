import { fileURLToPath } from "node:url";

export type Config = {
  port: number;
  production: boolean;
  /** Where live connections may come from. Null in development: any origin. */
  origin: string | null;
  /** The built web app. */
  webDir: string;
  mongoUri: string;
  mongoDb: string;
  /** Needed to set the first admin password. Null: setting it is turned off. */
  adminSetupCode: string | null;
  /** The header holding the visitor's address, set by the hosting. Null: the connection's own. */
  addressHeader: string | null;
  /** Shown on the privacy page, for questions. */
  contact: string | null;
  youtube: {
    /** Null: searching and links are turned off. */
    key: string | null;
    url: string;
    /** Searches a day, for the whole app and for one room. */
    perDay: number;
    perRoom: number;
  };
};

export function readConfig(env: NodeJS.ProcessEnv): Config {
  const production = env.NODE_ENV === "production";
  // Render sets RENDER_EXTERNAL_URL to the service's own address.
  const address = env.APP_ORIGIN || env.RENDER_EXTERNAL_URL;
  if (production && !address) {
    throw new Error("Set APP_ORIGIN to the site's address, such as https://example.onrender.com");
  }
  if (production && !env.MONGODB_URI) {
    throw new Error("Set MONGODB_URI to the database's address");
  }
  return {
    // Render sets PORT. In development the web app expects 3001, and a PORT set by
    // some other tool is meant for the web app.
    port: (production && Number(env.PORT)) || 3001,
    production,
    origin: address ? new URL(address).origin : null,
    // The same from src/ and from dist/.
    webDir: fileURLToPath(new URL("../../web/dist", import.meta.url)),
    mongoUri: env.MONGODB_URI || "mongodb://127.0.0.1:27017",
    mongoDb: env.MONGODB_DB || "play-queue-up",
    adminSetupCode: env.ADMIN_SETUP_CODE || null,
    // Render's traffic passes through Cloudflare, which sets this one. X-Forwarded-For
    // is no use: a visitor can put a false address in front of it.
    addressHeader: env.RENDER ? "cf-connecting-ip" : null,
    contact: env.CONTACT || null,
    youtube: {
      key: env.YOUTUBE_API_KEY || null,
      url: "https://www.googleapis.com/youtube/v3",
      perDay: Number(env.YOUTUBE_SEARCH_LIMIT) || 100,
      perRoom: Number(env.ROOM_SEARCH_LIMIT) || 40,
    },
  };
}
