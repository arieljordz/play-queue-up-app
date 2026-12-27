import { MAX_PERSON_NAME, PIN_LENGTH, type Room } from "@pqu/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, LogIn } from "lucide-react";
import { Link, Navigate, useLocation, useParams } from "react-router";
import { ApiError, api, queryClient } from "../../app/api";
import { setMyName, useMyName } from "../../app/myName";
import { roomsQuery, sessionQuery } from "../../app/queries";
import Button from "../../ui/Button";
import Field from "../../ui/Field";
import LoadProblem from "../../ui/LoadProblem";
import Message from "../../ui/Message";
import { useTitle } from "../../ui/useTitle";
import { useFind } from "../find/findStore";
import PinBoxes from "./PinBoxes";
import RoomAvatar from "./RoomAvatar";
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
    <div className="mx-auto max-w-md space-y-4">
      <Link to="/" className="inline-flex min-h-11 items-center gap-2 underline">
        <ArrowLeft aria-hidden className="size-5" />
        All rooms
      </Link>
      {notice && <Message look="info">{notice}</Message>}
      {room ? (
        <div className="space-y-6 sm:rounded-2xl sm:border sm:border-line sm:bg-surface sm:p-8">
          <div className="flex flex-col items-center text-center">
            <RoomAvatar avatar={room.avatar} className="size-24 rounded-2xl text-5xl" />
            <h1 className="mt-3 max-w-full text-2xl font-bold wrap-break-word">{room.name}</h1>
            <p className="text-sm text-muted">{devicesText(room.devices)}</p>
          </div>
          <PinForm key={room.id} roomId={room.id} />
        </div>
      ) : (
        <p>This room no longer exists.</p>
      )}
    </div>
  );
}

function PinForm({ roomId }: { roomId: string }) {
  const pinField = useRef<HTMLInputElement>(null);
  const [pin, setPin] = useState("");
  const [name, setName] = useState(useMyName.getState().name);
  const [knowsName] = useState(name !== "");
  const enter = useMutation({
    mutationFn: (pin: string) => api<{ room: Room }>("POST", "/session", { roomId, pin }),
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
    if (pin.length < PIN_LENGTH) pinField.current?.focus();
    else if (!enter.isPending) enter.mutate(pin);
  };
  const type = (digits: string) => {
    setPin(digits);
    // The last digit enters. Not when a digit was only replaced or typed twice.
    if (digits.length === PIN_LENGTH && pin.length < PIN_LENGTH) enter.mutate(digits);
  };
  const left = enter.error instanceof ApiError ? enter.error.attemptsLeft : undefined;

  return (
    <form onSubmit={submit} className="space-y-6">
      <Field
        // Asked only once: the device remembers it.
        autoFocus={!knowsName}
        enterKeyHint="next"
        label="Your name (optional)"
        hint="The room sees it on videos you add."
        autoComplete="nickname"
        maxLength={MAX_PERSON_NAME}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <PinBoxes
        ref={pinField}
        autoFocus={knowsName}
        readOnly={enter.isPending}
        value={pin}
        onValue={type}
        error={
          enter.error && (
            <>
              {enter.error.message}
              {left !== undefined && `. ${left} ${left === 1 ? "try" : "tries"} left.`}
            </>
          )
        }
      />
      <Button type="submit" icon={LogIn} className="w-full" disabled={enter.isPending}>
        {enter.isPending ? "Checking…" : "Enter"}
      </Button>
      <p className="text-center text-sm text-muted">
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
