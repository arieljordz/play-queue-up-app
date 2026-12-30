import type { DataChanged, LiveRefusal, Room, RoomClosedReason } from "@pqu/shared";
import { useEffect, useEffectEvent } from "react";
import { queryClient } from "../app/api";
import { dataChanged, sessionQuery } from "../app/queries";
import { connection, resetRoom } from "./roomStore";
import { socket } from "./socket";

const RETRY_MS = 5000;

/** Keeps this tab connected to its room while mounted. */
export function useRoomConnection(
  roomId: string,
  onSignedOut: (reason: RoomClosedReason | "unknown") => void,
) {
  const signedOut = useEffectEvent(onSignedOut);

  useEffect(() => {
    resetRoom();
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    // For the two cases Socket.IO does not retry: the server ended the connection,
    // or refused it. Another tab may have left the room, or entered another one.
    const checkAndReconnect = async () => {
      try {
        const room = await queryClient.fetchQuery({ ...sessionQuery, staleTime: 0 });
        if (!stopped && room?.id === roomId) socket.connect();
      } catch {
        if (!stopped) timer = setTimeout(checkAndReconnect, RETRY_MS);
      }
    };

    const onConnect = () => {
      // The room may have changed while this device was away.
      void queryClient.invalidateQueries({ queryKey: sessionQuery.queryKey });
      dataChanged("library");
      dataChanged("playlists");
    };
    const onDisconnect = (reason: string) => {
      connection.lost();
      if (reason === "io server disconnect") timer = setTimeout(checkAndReconnect, 500);
    };
    const onRefused = (error: Error) => {
      if (socket.active) return; // A network problem. It tries again by itself.
      if ((error.message as LiveRefusal) === "SIGNED_OUT") signedOut("unknown");
      else timer = setTimeout(checkAndReconnect, RETRY_MS);
    };
    const onUpdated = (room: Room) => queryClient.setQueryData(sessionQuery.queryKey, room);
    const onData = (what: DataChanged) => dataChanged(what);
    const onClosed = (reason: RoomClosedReason) => signedOut(reason);

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onRefused);
    socket.on("room:devices", connection.setDevices);
    socket.on("room:snapshot", connection.setSnapshot);
    socket.on("queue:applied", connection.applyChange);
    socket.on("player:state", connection.setPlayer);
    socket.on("player:seek", connection.setSeek);
    socket.on("room:updated", onUpdated);
    socket.on("room:closed", onClosed);
    socket.on("data:changed", onData);
    socket.connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onRefused);
      socket.off("room:devices", connection.setDevices);
      socket.off("room:snapshot", connection.setSnapshot);
      socket.off("queue:applied", connection.applyChange);
      socket.off("player:state", connection.setPlayer);
      socket.off("player:seek", connection.setSeek);
      socket.off("room:updated", onUpdated);
      socket.off("room:closed", onClosed);
      socket.off("data:changed", onData);
      socket.disconnect();
    };
  }, [roomId]);
}
