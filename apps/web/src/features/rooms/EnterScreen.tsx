import type { Room } from "@pqu/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router";
import { ApiError, api, queryClient } from "../../app/api";
import { roomsQuery, sessionQuery } from "../../app/queries";
import Button from "../../ui/Button";
import LoadProblem from "../../ui/LoadProblem";
import Message from "../../ui/Message";
import PinField from "../../ui/PinField";
import RoomLabel from "./RoomLabel";
import { devicesText } from "./text";

/** Asks for a room's PIN. Invite links open this screen. */
export default function EnterScreen() {
  const { id } = useParams();
  const rooms = useQuery(roomsQuery);
  const session = useQuery(sessionQuery);
  const notice = (useLocation().state as { notice?: string } | null)?.notice;

  if (session.data && session.data.id === id) return <Navigate to="/room" replace />;
  const failed = rooms.data ? null : rooms.error;
  if (failed) return <LoadProblem error={failed} retry={rooms.refetch} />;
  if (!rooms.data || session.isPending) return <p role="status">Loading…</p>;

  const room = rooms.data.find((r) => r.id === id);
  return (
    <div className="space-y-4">
      {notice && <Message look="info">{notice}</Message>}
      {room ? (
        <>
          <h1>
            <RoomLabel room={room}>{devicesText(room.devices)}</RoomLabel>
          </h1>
          <PinForm key={room.id} roomId={room.id} />
        </>
      ) : (
        <p>This room no longer exists.</p>
      )}
      <Link to="/" className="inline-flex min-h-11 items-center underline">
        All rooms
      </Link>
    </div>
  );
}

function PinForm({ roomId }: { roomId: string }) {
  const [pin, setPin] = useState("");
  const enter = useMutation({
    mutationFn: () => api<{ room: Room }>("POST", "/session", { roomId, pin }),
    // The screen above then moves on to the room.
    onSuccess: ({ room }) => queryClient.setQueryData(sessionQuery.queryKey, room),
    onError: () => setPin(""),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    enter.mutate();
  };
  const left = enter.error instanceof ApiError ? enter.error.attemptsLeft : undefined;

  return (
    <form onSubmit={submit} className="space-y-4">
      <PinField label="PIN" type="password" required autoFocus value={pin} onValue={setPin} />
      {enter.error && (
        <Message>
          {enter.error.message}
          {left !== undefined && `. ${left} ${left === 1 ? "try" : "tries"} left.`}
        </Message>
      )}
      <Button type="submit" className="w-full" disabled={enter.isPending}>
        {enter.isPending ? "Checking…" : "Enter"}
      </Button>
    </form>
  );
}
