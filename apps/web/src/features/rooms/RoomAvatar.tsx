import type { Avatar } from "@pqu/shared";
import { AVATAR_ICONS, AVATAR_TILES } from "./avatars";

/** A room's avatar on its own color. The class name gives the size, and its text size the icon's. */
export default function RoomAvatar({ avatar, className }: { avatar: Avatar; className: string }) {
  const Icon = AVATAR_ICONS[avatar];
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center bg-linear-to-br from-white/15 to-black/25 text-white ${AVATAR_TILES[avatar]} ${className}`}
    >
      <Icon className="size-[1.1em]" strokeWidth={1.5} />
    </span>
  );
}
