import type { Room, RoomClosedReason } from "@pqu/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Navigate } from "react-router";
import { api, queryClient } from "../../app/api";
import { sessionQuery } from "../../app/queries";
import { useRoom } from "../../live/roomStore";
import { useRoomConnection } from "../../live/useRoomConnection";
import Button from "../../ui/Button";
import LoadProblem from "../../ui/LoadProblem";
import Message from "../../ui/Message";
import QueueView from "../queue/QueueView";
import InviteDialog from "./InviteDialog";
import RoomLabel from "./RoomLabel";
import { devicesText } from "./text";

type SignedOut = { roomId: string; reason: RoomClosedReason | "unknown" };

const NOTICES: Record<SignedOut["reason"], string> = {
  "pin-changed": "The room's PIN was changed. Enter the new one to come back.",
  deleted: "This room was deleted.",
  unknown: "You were signed out of this room. Its PIN may have changed.",
};

export default function RoomScreen() {
  const session = useQuery(sessionQuery);
  const [signedOut, setSignedOut] = useState<SignedOut | null>(null);

  if (signedOut) {
    const to = signedOut.reason === "deleted" ? "/" : `/enter/${signedOut.roomId}`;
    return <Navigate to={to} replace state={{ notice: NOTICES[signedOut.reason] }} />;
  }
  if (session.data) {
    const room = session.data;
    return (
      <OpenRoom
        key={room.id}
        room={room}
        onSignedOut={(reason) => {
          setSignedOut({ roomId: room.id, reason });
          queryClient.setQueryData(sessionQuery.queryKey, null);
          void queryClient.invalidateQueries({ queryKey: ["rooms"] });
        }}
      />
    );
  }
  if (session.error) return <LoadProblem error={session.error} retry={session.refetch} />;
  if (session.isPending) return <p role="status">Loading…</p>;
  return <Navigate to="/" replace />;
}

type Props = { room: Room; onSignedOut: (reason: SignedOut["reason"]) => void };

function OpenRoom({ room, onSignedOut }: Props) {
  useRoomConnection(room.id, onSignedOut);
  const ready = useRoom((state) => state.ready);
  const devices = useRoom((state) => state.devices);
  const [inviting, setInviting] = useState(false);
  const leave = useMutation({
    mutationFn: () => api("DELETE", "/session"),
    onSuccess: () => {
      queryClient.setQueryData(sessionQuery.queryKey, null);
      void queryClient.invalidateQueries({ queryKey: ["rooms"] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0">
          <RoomLabel room={room}>
            <span role="status">{ready ? devicesText(devices) : "Connecting…"}</span>
          </RoomLabel>
        </h1>
        <div className="flex gap-2">
          <Button onClick={() => setInviting(true)}>Invite</Button>
          <Button look="plain" onClick={() => leave.mutate()} disabled={leave.isPending}>
            Leave
          </Button>
        </div>
      </div>
      {leave.error && <Message>{leave.error.message}</Message>}
      <QueueView />
      {inviting && <InviteDialog room={room} onClose={() => setInviting(false)} />}
    </div>
  );
}
