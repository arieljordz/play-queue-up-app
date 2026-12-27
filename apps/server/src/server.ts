import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Config } from "./config.js";
import { openDb } from "./db/db.js";
import { createApp } from "./http/app.js";
import { createLive } from "./live/live.js";
import { createAdmin } from "./services/admin.js";
import { createAttempts } from "./services/attempts.js";
import { createPlayers } from "./services/players.js";
import { createQueues } from "./services/queues.js";
import { createRooms } from "./services/rooms.js";
import { createSessions } from "./services/sessions.js";

/** Starts everything. Resolves once it accepts connections. */
export async function startServer(config: Config) {
  const db = openDb(config.mongoUri, config.mongoDb);
  const sessions = createSessions(db);
  const attempts = createAttempts(db);
  const queues = createQueues(db);
  const players = createPlayers(db);

  // The live server needs the HTTP server, and the pages need the live server.
  const http = createServer((req, res) => app(req, res));
  const live = createLive(http, config, { sessions, queues, players });
  const rooms = createRooms({ db, sessions, attempts, queues, players, live });
  const admin = createAdmin({ db, sessions, attempts, setupCode: config.adminSetupCode });
  const app = createApp(config, { rooms, admin, sessions, live });

  void db.ensureIndexes();
  await new Promise<void>((resolve, reject) => {
    http.once("error", reject);
    http.listen(config.port, resolve);
  });
  return {
    port: (http.address() as AddressInfo).port,
    db,
    /** Disconnects every device (they reconnect by themselves) and stops. */
    async close() {
      await live.close();
      await db.close();
    },
  };
}
