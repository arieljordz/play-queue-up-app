import type { Room } from "@pqu/shared";
import type { ReactNode } from "react";
import { AVATAR_ICONS } from "./avatars";

/** A room's avatar and name, with a smaller line below. */
export default function RoomLabel({ room, children }: { room: Room; children?: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span aria-hidden className="text-3xl">
        {AVATAR_ICONS[room.avatar]}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-lg font-semibold">{room.name}</span>
        <span className="block text-sm text-neutral-600 dark:text-neutral-400">{children}</span>
      </span>
    </span>
  );
}
