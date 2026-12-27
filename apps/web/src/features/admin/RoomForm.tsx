import {
  AVATARS,
  MAX_ROOM_NAME,
  PIN_LENGTH,
  type CreateRoomInput,
  type Room,
  type UpdateRoomInput,
} from "@pqu/shared";
import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api, queryClient } from "../../app/api";
import { roomsQuery } from "../../app/queries";
import Button from "../../ui/Button";
import Field from "../../ui/Field";
import Message from "../../ui/Message";
import PinField from "../../ui/PinField";
import { AVATAR_ICONS } from "../rooms/avatars";

/** Creates a room, or edits the given one. */
export default function RoomForm({ room, onDone }: { room?: Room; onDone: () => void }) {
  const [name, setName] = useState(room?.name ?? "");
  const [avatar, setAvatar] = useState(room?.avatar ?? AVATARS[0]);
  const [pin, setPin] = useState("");
  const save = useMutation({
    mutationFn: () => {
      if (!room) {
        const input: CreateRoomInput = { name, avatar, pin };
        return api("POST", "/rooms", input);
      }
      const changes: UpdateRoomInput = { name, avatar, ...(pin && { pin }) };
      return api("PATCH", `/rooms/${room.id}`, changes);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: roomsQuery.queryKey });
      onDone();
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field
        label="Name"
        required
        autoFocus
        maxLength={MAX_ROOM_NAME}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <fieldset>
        <legend className="font-medium">Avatar</legend>
        <div className="mt-1 grid grid-cols-6 gap-2">
          {AVATARS.map((option) => (
            <label
              key={option}
              className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg text-2xl has-checked:bg-accent-soft has-checked:ring-2 has-checked:ring-accent has-focus-visible:outline-2"
            >
              <input
                type="radio"
                name="avatar"
                className="sr-only"
                aria-label={option}
                checked={avatar === option}
                onChange={() => setAvatar(option)}
              />
              <span aria-hidden>{AVATAR_ICONS[option]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <PinField
        label={room ? "New PIN" : "PIN"}
        hint={
          room
            ? `${PIN_LENGTH} digits. Leave empty to keep the current one. A new PIN signs every device out.`
            : `${PIN_LENGTH} digits. It cannot be shown again later, only changed.`
        }
        required={!room}
        value={pin}
        onValue={setPin}
      />
      {save.error && <Message>{save.error.message}</Message>}
      <Button type="submit" disabled={save.isPending}>
        Save
      </Button>
    </form>
  );
}
