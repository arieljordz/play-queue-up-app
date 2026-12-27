import { MAX_ROOMS, type RoomWithDevices } from "@pqu/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { DoorOpen, KeyRound, LogOut, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { api, queryClient } from "../../app/api";
import { roomsQuery } from "../../app/queries";
import Button from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import Empty from "../../ui/Empty";
import LoadProblem from "../../ui/LoadProblem";
import Message from "../../ui/Message";
import RoomLabel from "../rooms/RoomLabel";
import { devicesText } from "../rooms/text";
import RoomForm from "./RoomForm";
import { ChangePasswordForm } from "./SignInForms";

type Open =
  | { dialog: "create" }
  | { dialog: "edit"; room: RoomWithDevices }
  | { dialog: "delete"; room: RoomWithDevices }
  | { dialog: "password" }
  | null;

export default function ManageRooms() {
  const rooms = useQuery(roomsQuery);
  const [open, setOpen] = useState<Open>(null);
  const [done, setDone] = useState("");
  const navigate = useNavigate();
  const close = () => setOpen(null);
  const show = (next: Open) => {
    setDone("");
    setOpen(next);
  };
  const finish = (text: string) => {
    close();
    setDone(text);
  };
  const count = rooms.data?.length ?? 0;
  const full = count >= MAX_ROOMS;

  return (
    <div data-roomy className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Manage rooms</h1>
          {rooms.data && (
            <p className="text-sm text-muted">
              {count} of {MAX_ROOMS} rooms{full && ". Delete one to make another."}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            className="flex items-center gap-2"
            onClick={() => show({ dialog: "create" })}
            disabled={!rooms.data || full}
          >
            <Plus aria-hidden className="size-5" />
            New room
          </Button>
          <Button
            look="plain"
            className="flex items-center gap-2"
            onClick={() => show({ dialog: "password" })}
          >
            <KeyRound aria-hidden className="size-5" />
            Password
          </Button>
          {/* Leaving the page signs out. */}
          <Button
            look="plain"
            className="flex items-center gap-2"
            onClick={() => void navigate("/")}
          >
            <LogOut aria-hidden className="size-5" />
            Sign out
          </Button>
        </div>
      </div>
      <p role="status" className="rounded-lg bg-raised p-3 empty:hidden">
        {done}
      </p>
      {rooms.data ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.data.map((room) => (
            <li key={room.id} className="space-y-4 rounded-xl border border-line bg-surface p-4">
              <RoomLabel room={room}>{devicesText(room.devices)}</RoomLabel>
              <span className="flex gap-2">
                <Button
                  look="plain"
                  className="flex flex-1 items-center justify-center gap-2"
                  aria-label={`Edit ${room.name}`}
                  onClick={() => show({ dialog: "edit", room })}
                >
                  <Pencil aria-hidden className="size-4" />
                  Edit
                </Button>
                <Button
                  look="delete"
                  className="flex flex-1 items-center justify-center gap-2"
                  aria-label={`Delete ${room.name}`}
                  onClick={() => show({ dialog: "delete", room })}
                >
                  <Trash2 aria-hidden className="size-4" />
                  Delete
                </Button>
              </span>
            </li>
          ))}
          {count === 0 && (
            <li className="col-span-full">
              <Empty icon={DoorOpen} title="There are no rooms yet">
                Press “New room” to create the first one.
              </Empty>
            </li>
          )}
        </ul>
      ) : rooms.error ? (
        <LoadProblem error={rooms.error} retry={rooms.refetch} />
      ) : (
        <p role="status">Loading rooms…</p>
      )}

      {open?.dialog === "create" && (
        <Dialog title="New room" onClose={close}>
          <RoomForm onDone={finish} />
        </Dialog>
      )}
      {open?.dialog === "edit" && (
        <Dialog title={`Edit ${open.room.name}`} onClose={close}>
          <RoomForm room={open.room} onDone={finish} />
        </Dialog>
      )}
      {open?.dialog === "delete" && (
        <Dialog title={`Delete ${open.room.name}?`} onClose={close}>
          <DeleteRoom room={open.room} onDone={() => finish(`${open.room.name} was deleted.`)} />
        </Dialog>
      )}
      {open?.dialog === "password" && (
        <Dialog title="Change password" onClose={close}>
          <ChangePasswordForm onDone={() => finish("The admin password was changed.")} />
        </Dialog>
      )}
    </div>
  );
}

function DeleteRoom({ room, onDone }: { room: RoomWithDevices; onDone: () => void }) {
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
        Its queue, library and playlists are deleted, and its devices are signed out. This cannot be
        undone.
      </p>
      {room.devices > 0 && (
        <p className="font-medium">{devicesText(room.devices)} connected right now.</p>
      )}
      {remove.error && <Message>{remove.error.message}</Message>}
      <Button
        look="danger"
        className="w-full"
        onClick={() => remove.mutate()}
        disabled={remove.isPending}
      >
        Delete room
      </Button>
    </div>
  );
}
