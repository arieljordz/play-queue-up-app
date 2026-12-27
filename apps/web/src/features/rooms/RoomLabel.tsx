import type { Room } from "@pqu/shared";
import type { ReactNode } from "react";
import RoomAvatar from "./RoomAvatar";

/** A room's avatar and name, with a smaller line below. */
export default function RoomLabel({ room, children }: { room: Room; children?: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <RoomAvatar avatar={room.avatar} className="size-12 rounded-lg text-2xl" />
      <span className="min-w-0">
        <span className="block truncate text-lg font-semibold">{room.name}</span>
        <span className="block text-sm text-muted">{children}</span>
      </span>
    </span>
  );
}
