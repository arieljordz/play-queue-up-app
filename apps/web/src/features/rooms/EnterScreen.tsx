import { MAX_PERSON_NAME, type Room } from "@pqu/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router";
import { ApiError, api, queryClient } from "../../app/api";
import { setMyName, useMyName } from "../../app/myName";
import { roomsQuery, sessionQuery } from "../../app/queries";
import Button from "../../ui/Button";
import Field from "../../ui/Field";
import LoadProblem from "../../ui/LoadProblem";
import Message from "../../ui/Message";
import PinField from "../../ui/PinField";
import { useTitle } from "../../ui/useTitle";
import { useFind } from "../find/findStore";
import RoomLabel from "./RoomLabel";
import { devicesText } from "./text";

/** Asks for a room's PIN. Invite links open this screen. */
export default function EnterScreen() {
  const { id } = useParams();
  useTitle("Enter a room");
  const rooms = useQuery(roomsQuery);
  const session = useQuery(sessionQuery);
  const notice = (useLocation().state as { notice?: string } | null)?.notice;

  // Something shared from another app waits in Find.
  const isSharing = useFind((state) => state.text !== "");

  if (session.data && session.data.id === id) {
    return <Navigate to={isSharing ? "/room/find" : "/room"} replace />;
  }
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
  const pinField = useRef<HTMLInputElement>(null);
  const [pin, setPin] = useState("");
  const [name, setName] = useState(useMyName.getState().name);
  const enter = useMutation({
    mutationFn: () => api<{ room: Room }>("POST", "/session", { roomId, pin }),
    // The screen above then moves on to the room.
    onSuccess: ({ room }) => {
      setMyName(name);
      queryClient.setQueryData(sessionQuery.queryKey, room);
    },
    onError: () => {
      setPin("");
      pinField.current?.focus(); // Ready for the next try.
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    enter.mutate();
  };
  const left = enter.error instanceof ApiError ? enter.error.attemptsLeft : undefined;

  return (
    <form onSubmit={submit} className="space-y-4">
      <PinField
        ref={pinField}
        label="PIN"
        type="password"
        required
        autoFocus
        value={pin}
        onValue={setPin}
        error={
          enter.error && (
            <>
              {enter.error.message}
              {left !== undefined && `. ${left} ${left === 1 ? "try" : "tries"} left.`}
            </>
          )
        }
      />
      <Field
        label="Your name (optional)"
        hint="The room sees it on videos you add."
        autoComplete="nickname"
        maxLength={MAX_PERSON_NAME}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <Button type="submit" className="w-full" disabled={enter.isPending}>
        {enter.isPending ? "Checking…" : "Enter"}
      </Button>
      <p className="text-sm text-muted">
        By entering you agree to the{" "}
        <a href="https://www.youtube.com/t/terms" className="underline">
          YouTube Terms of Service
        </a>{" "}
        and to this app&apos;s{" "}
        <Link to="/about" className="underline">
          privacy notes
        </Link>
        .
      </p>
    </form>
  );
}
