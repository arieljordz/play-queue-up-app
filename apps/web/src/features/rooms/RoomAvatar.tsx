import type { Avatar } from "@pqu/shared";
import { AVATAR_ICONS, AVATAR_TILES } from "./avatars";

/** A room's avatar on its own color. The class name gives the size. */
export default function RoomAvatar({ avatar, className }: { avatar: Avatar; className: string }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center ${AVATAR_TILES[avatar]} ${className}`}
    >
      {AVATAR_ICONS[avatar]}
    </span>
  );
}
