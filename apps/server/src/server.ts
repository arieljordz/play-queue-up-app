import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Config } from "./config.js";
import { openDb } from "./db/db.js";
import { createApp } from "./http/app.js";
import { createLive } from "./live/live.js";
import { createAdmin } from "./services/admin.js";
import { createAttempts } from "./services/attempts.js";
import { createFind } from "./services/find.js";
import { createLibrary, type Changed } from "./services/library.js";
import { createBackups } from "./services/backups.js";
import { createPause } from "./services/pause.js";
import { createPlayers } from "./services/players.js";
import { createPlaylists } from "./services/playlists.js";
import { createQueues } from "./services/queues.js";
import { createRooms } from "./services/rooms.js";
import { createSessions } from "./services/sessions.js";
import { createVideos } from "./services/videos.js";
import { createYouTube } from "./youtube/client.js";
import { createUsage } from "./youtube/usage.js";

/** Starts everything. Resolves once it accepts connections. */
export async function startServer(config: Config) {
  const db = openDb(config.mongoUri, config.mongoDb);
  const pause = createPause();
  const sessions = createSessions(db);
  const attempts = createAttempts(db);
  const usage = createUsage(db, config.youtube);
  const youtube = createYouTube(config.youtube, usage);
  const videos = createVideos(db, youtube);
  const find = createFind({ db, youtube, usage, videos });
  const changed: Changed = (roomId, what) => live.sendChanged(roomId, what);
  const library = createLibrary(db, videos, changed);
  const playlists = createPlaylists({ db, videos, library, changed });
  const queues = createQueues({ db, videos, library });
  const players = createPlayers(db, library);

  // The live server needs the HTTP server, and the pages need the live server.
  const http = createServer((req, res) => app(req, res));
  const live = createLive(http, config, { sessions, queues, players, videos, pause });
  const rooms = createRooms({ db, sessions, attempts, queues, players, library, playlists, live });
  const admin = createAdmin({ db, sessions, attempts, setupCode: config.adminSetupCode });
  const backups = createBackups({ db, live, pause });
  const app = createApp(config, {
    rooms,
    admin,
    sessions,
    live,
    find,
    library,
    playlists,
    usage,
    backups,
    pause,
  });

  await new Promise<void>((resolve, reject) => {
    http.once("error", reject);
    http.listen(config.port, resolve);
  });
  void db.ensureIndexes();
  const stopRefreshing = videos.keepFresh();
  return {
    port: (http.address() as AddressInfo).port,
    db,
    queues,
    /** Disconnects every device (they reconnect by themselves) and stops. */
    async close() {
      await live.close();
      const refreshed = stopRefreshing();
      await db.close();
      await refreshed;
    },
  };
}
