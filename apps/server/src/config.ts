import { fileURLToPath } from "node:url";

export type Config = {
  port: number;
  production: boolean;
  /** Where live connections may come from. Null in development: any origin. */
  origin: string | null;
  /** The built web app. */
  webDir: string;
};

export function readConfig(env: NodeJS.ProcessEnv): Config {
  const production = env.NODE_ENV === "production";
  // Render sets RENDER_EXTERNAL_URL to the service's own address.
  const address = env.APP_ORIGIN || env.RENDER_EXTERNAL_URL;
  if (production && !address) {
    throw new Error("Set APP_ORIGIN to the site's address, such as https://example.onrender.com");
  }
  return {
    port: Number(env.PORT) || 3001,
    production,
    origin: address ? new URL(address).origin : null,
    // The same from src/ and from dist/.
    webDir: fileURLToPath(new URL("../../web/dist", import.meta.url)),
  };
}
