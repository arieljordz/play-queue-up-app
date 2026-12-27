import { MAX_ROOMS, type Room } from "@pqu/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, queryClient } from "../../app/api";
import { roomsQuery } from "../../app/queries";
import Button from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import LoadProblem from "../../ui/LoadProblem";
import Message from "../../ui/Message";
import RoomLabel from "../rooms/RoomLabel";
import { devicesText } from "../rooms/text";
import RoomForm from "./RoomForm";
import { ChangePasswordForm } from "./SignInForms";
import { signOut } from "./signOut";

type Open =
  | { dialog: "create" }
  | { dialog: "edit"; room: Room }
  | { dialog: "delete"; room: Room }
  | { dialog: "password" }
  | null;

export default function ManageRooms() {
  const rooms = useQuery(roomsQuery);
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const full = (rooms.data?.length ?? 0) >= MAX_ROOMS;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Rooms</h1>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setOpen({ dialog: "create" })} disabled={!rooms.data || full}>
          New room
        </Button>
        <Button look="plain" onClick={() => setOpen({ dialog: "password" })}>
          Change password
        </Button>
        <Button look="plain" onClick={() => void signOut().catch(() => {})}>
          Sign out
        </Button>
      </div>
      {full && <p>There can be up to {MAX_ROOMS} rooms. Delete one to make another.</p>}
      {rooms.data ? (
        <ul className="space-y-2">
          {rooms.data.map((room) => (
            <li
              key={room.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-900"
            >
              <RoomLabel room={room}>{devicesText(room.devices)}</RoomLabel>
              <span className="flex gap-2">
                <Button
                  look="plain"
                  aria-label={`Edit ${room.name}`}
                  onClick={() => setOpen({ dialog: "edit", room })}
                >
                  Edit
                </Button>
                <Button
                  look="plain"
                  aria-label={`Delete ${room.name}`}
                  onClick={() => setOpen({ dialog: "delete", room })}
                >
                  Delete
                </Button>
              </span>
            </li>
          ))}
          {rooms.data.length === 0 && <li>No rooms yet. Create the first one.</li>}
        </ul>
      ) : rooms.error ? (
        <LoadProblem error={rooms.error} retry={rooms.refetch} />
      ) : (
        <p role="status">Loading rooms…</p>
      )}

      {open?.dialog === "create" && (
        <Dialog title="New room" onClose={close}>
          <RoomForm onDone={close} />
        </Dialog>
      )}
      {open?.dialog === "edit" && (
        <Dialog title={`Edit ${open.room.name}`} onClose={close}>
          <RoomForm room={open.room} onDone={close} />
        </Dialog>
      )}
      {open?.dialog === "delete" && (
        <Dialog title={`Delete ${open.room.name}?`} onClose={close}>
          <DeleteRoom room={open.room} onDone={close} />
        </Dialog>
      )}
      {open?.dialog === "password" && (
        <Dialog title="Change password" onClose={close}>
          <ChangePasswordForm onDone={close} />
        </Dialog>
      )}
    </div>
  );
}

function DeleteRoom({ room, onDone }: { room: Room; onDone: () => void }) {
  const remove = useMutation({
    mutationFn: () => api("DELETE", `/rooms/${room.id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: roomsQuery.queryKey });
      onDone();
    },
  });
  return (
    <div className="space-y-4">
      <p>
        Everything in the room is deleted, and its devices are signed out. This cannot be undone.
      </p>
      {remove.error && <Message>{remove.error.message}</Message>}
      <Button look="danger" onClick={() => remove.mutate()} disabled={remove.isPending}>
        Delete room
      </Button>
    </div>
  );
}
