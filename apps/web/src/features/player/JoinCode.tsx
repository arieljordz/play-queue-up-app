import type { Room } from "@pqu/shared";
import RoomCode from "../rooms/RoomCode";

/** Fills the player's own tab while nothing plays, so that people can join from afar (P12). */
export default function JoinCode({ room }: { room: Room }) {
  return (
    <section
      aria-label="Join this room"
      className="[container-type:size] flex size-full flex-col items-center justify-center gap-[2vh] p-3 text-center short:flex-row short:gap-6 short:text-left stacked:flex-row stacked:gap-4 stacked:text-left"
    >
      <RoomCode
        room={room}
        className="size-[min(65cqh,90cqw)] shrink-0 short:size-[min(85cqh,50cqw)] stacked:size-[min(85cqh,50cqw)]"
      />
      <div className="min-w-0 shrink-0 short:shrink stacked:shrink">
        <p className="text-xl font-extrabold wrap-anywhere sm:text-3xl min-[100rem]:text-4xl">
          Scan to join {room.name}
        </p>
        <p className="mt-1 text-muted sm:text-xl">Then enter the PIN and add videos.</p>
      </div>
    </section>
  );
}
