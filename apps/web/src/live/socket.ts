import type { ClientToServer, ServerToClient } from "@pqu/shared";
import { io, type Socket } from "socket.io-client";

export type LiveSocket = Socket<ServerToClient, ClientToServer>;

/** The one live connection of this tab. Reconnects by itself. */
export const socket: LiveSocket = io({
  path: "/api/live",
  autoConnect: false,
  transports: ["websocket", "polling"],
  reconnectionDelayMax: 5000,
});
