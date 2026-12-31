import { devicesText } from "./text";

/** How many devices are in a room, with a dot while there are any. */
export default function RoomDevices({ count }: { count: number }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-sm text-muted">
      {count > 0 && <span aria-hidden className="size-2 shrink-0 rounded-full bg-accent" />}
      <span className="truncate">{devicesText(count)}</span>
    </span>
  );
}
