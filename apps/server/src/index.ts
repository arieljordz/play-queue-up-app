import { readConfig } from "./config.js";
import { startServer } from "./server.js";

const server = await startServer(readConfig(process.env));
console.log(`Listening on port ${server.port}`);

// Render sends SIGTERM before it replaces the service, and allows 30 seconds.
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, async () => {
    setTimeout(() => process.exit(1), 10_000).unref();
    await server.close();
    process.exit(0);
  });
}
