import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Config } from "./config.js";
import { createApp } from "./http/app.js";
import { createLive } from "./live/live.js";

/** Starts everything. Resolves once it accepts connections. */
export async function startServer(config: Config) {
  const http = createServer(createApp(config));
  const io = createLive(http, config);
  await new Promise<void>((resolve, reject) => {
    http.once("error", reject);
    http.listen(config.port, resolve);
  });
  return {
    port: (http.address() as AddressInfo).port,
    /** Disconnects every device (they reconnect by themselves) and stops. */
    close: () => io.close(),
  };
}
