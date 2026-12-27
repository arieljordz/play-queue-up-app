// The phase 0 live connection trial. Open to anyone, apart from the rooms.
// Remove it, and its page, once the trials in docs/trials.md are done.
import { randomUUID } from "node:crypto";
import { trialPing, type TrialClientToServer, type TrialServerToClient } from "@pqu/shared";
import type { Namespace } from "socket.io";
import type { LiveServer } from "./live.js";

export function addTrial(io: LiveServer) {
  const trial = io.of("/trial") as unknown as Namespace<TrialClientToServer, TrialServerToClient>;
  const hello = { instanceId: randomUUID().slice(0, 8), startedAt: Date.now() };
  const sendCount = () => trial.emit("trial:devices", trial.sockets.size);

  trial.on("connection", (socket) => {
    socket.emit("server:hello", hello);
    sendCount();
    socket.on("disconnect", sendCount);
    socket.on("trial:ping", (data, reply) => {
      const ping = trialPing.safeParse(data);
      if (ping.success) socket.broadcast.emit("trial:ping", ping.data);
      if (typeof reply === "function") reply({ ok: ping.success });
    });
  });
}
