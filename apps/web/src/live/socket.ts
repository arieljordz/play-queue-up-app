import type {
  ClientToServer,
  ServerToClient,
  TrialClientToServer,
  TrialServerToClient,
} from "@pqu/shared";
import { io, type Socket } from "socket.io-client";

const options = {
  path: "/api/live",
  autoConnect: false,
  transports: ["websocket", "polling"],
  reconnectionDelayMax: 5000,
};

/** The one live connection of this tab. Reconnects by itself when the network fails. */
export const socket: Socket<ServerToClient, ClientToServer> = io(options);

/** For the phase 0 trial only. */
export const trialSocket: Socket<TrialServerToClient, TrialClientToServer> = io("/trial", options);
