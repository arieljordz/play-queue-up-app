import type { Room, RoomClosedReason } from "@pqu/shared";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Navigate } from "react-router";
import { queryClient } from "../../app/api";
import { enterRoom, sessionQuery } from "../../app/queries";
import { useRoomConnection } from "../../live/useRoomConnection";
import LoadProblem from "../../ui/LoadProblem";
import OtherVersions from "../find/OtherVersions";

type SignedOut = { roomId: string; reason: RoomClosedReason | "unknown" };

const NOTICES: Record<SignedOut["reason"], string> = {
  "pin-changed": "The room's PIN was changed. Enter the new one to come back.",
  deleted: "This room was deleted.",
  restored: "The app was restored from a backup. Enter the PIN to come back.",
  unknown: "You were signed out of this room. Its PIN may have changed.",
};

/** Shows a page of the room this browser is signed in to, and keeps it connected. */
export default function RoomGate({ children }: { children: (room: Room) => ReactNode }) {
  const session = useQuery(sessionQuery);
  const [signedOut, setSignedOut] = useState<SignedOut | null>(null);

  if (signedOut) {
    const to = signedOut.reason === "deleted" ? "/" : `/enter/${signedOut.roomId}`;
    return <Navigate to={to} replace state={{ notice: NOTICES[signedOut.reason] }} />;
  }
  if (session.data) {
    const room = session.data;
    const onSignedOut = (reason: SignedOut["reason"]) => {
      setSignedOut({ roomId: room.id, reason });
      queryClient.setQueryData(sessionQuery.queryKey, null);
      void queryClient.invalidateQueries({ queryKey: ["rooms"] });
    };
    return (
      <Connected key={room.id} roomId={room.id} onSignedOut={onSignedOut}>
        {children(room)}
      </Connected>
    );
  }
  if (session.error) return <LoadProblem error={session.error} retry={session.refetch} />;
  if (session.isPending) return <p role="status">Loading…</p>;
  return <Navigate to="/" replace />;
}

type ConnectedProps = {
  roomId: string;
  onSignedOut: (reason: SignedOut["reason"]) => void;
  children: ReactNode;
};

function Connected({ roomId, onSignedOut, children }: ConnectedProps) {
  // Before anything below asks for its data.
  useState(() => enterRoom(roomId));
  useRoomConnection(roomId, onSignedOut);
  return (
    <>
      {children}
      <OtherVersions />
    </>
  );
}
