import type { RoomWithDevices } from "@pqu/shared";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, DoorOpen } from "lucide-react";
import { Link, useLocation } from "react-router";
import { roomsQuery, sessionQuery } from "../../app/queries";
import Empty from "../../ui/Empty";
import LoadProblem from "../../ui/LoadProblem";
import Message from "../../ui/Message";
import { greeting } from "../../ui/time";
import { useTitle } from "../../ui/useTitle";
import AdminLink from "../admin/AdminLink";
import RoomAvatar from "./RoomAvatar";
import RoomDevices from "./RoomDevices";

/** The first screen: choose a room. It looks like a room's Home (T12). */
export default function RoomsScreen() {
  useTitle("Rooms");
  const rooms = useQuery(roomsQuery);
  const session = useQuery(sessionQuery);
  const notice = (useLocation().state as { notice?: string } | null)?.notice;
  const current = rooms.data?.find((room) => room.id === session.data?.id);
  // Not before it is known which one this device is in: that one would jump.
  const others = session.isPending ? undefined : rooms.data?.filter((room) => room !== current);

  return (
    <div data-roomy className="space-y-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-extrabold lg:text-4xl">{greeting()}</h1>
        {notice && <Message look="info">{notice}</Message>}
        {current && <CurrentRoom room={current} />}
      </div>
      {others ? (
        (others.length > 0 || !current) && (
          <section aria-labelledby="choose" className="space-y-3">
            <h2 id="choose" className="text-xl font-extrabold">
              {current ? "Other rooms" : "Choose a room"}
            </h2>
            {others.length > 0 ? (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] lg:gap-4">
                {others.map((room) => (
                  <RoomTile key={room.id} room={room} />
                ))}
              </ul>
            ) : (
              <Empty icon={DoorOpen} title="There are no rooms yet">
                <AdminLink className="underline">Create one as admin</AdminLink>
              </Empty>
            )}
          </section>
        )
      ) : rooms.error ? (
        <LoadProblem error={rooms.error} retry={rooms.refetch} />
      ) : (
        <p role="status">Loading rooms…</p>
      )}
    </div>
  );
}

/** The room this device is signed in to. It needs no PIN. */
function CurrentRoom({ room }: { room: RoomWithDevices }) {
  return (
    <Link
      to="/room"
      className="group flex items-center gap-4 rounded-2xl bg-raised p-3.5 hover:bg-hover sm:gap-5 sm:p-4.5"
    >
      <RoomAvatar
        avatar={room.avatar}
        className="size-20 rounded-xl text-4xl sm:size-28 sm:text-6xl"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-muted">Go back to your room</span>
        <span className="line-clamp-2 text-xl/tight font-extrabold wrap-anywhere sm:text-2xl/tight">
          {room.name}
        </span>
        <RoomDevices count={room.devices} />
      </span>
      <span
        aria-hidden
        className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent group-hover:bg-accent-hover sm:size-16"
      >
        <ArrowRight className="size-6" />
      </span>
    </Link>
  );
}

function RoomTile({ room }: { room: RoomWithDevices }) {
  return (
    <li className="min-w-0">
      <Link
        to={`/enter/${room.id}`}
        className="group block h-full rounded-2xl bg-raised p-2.5 hover:bg-hover sm:p-3"
      >
        <span className="relative block">
          <RoomAvatar
            avatar={room.avatar}
            className="aspect-square w-full rounded-xl text-6xl sm:text-7xl"
          />
          {/* Only a hint for the mouse: the whole card is the link. */}
          <span
            aria-hidden
            className="absolute right-2 bottom-2 flex size-11 items-center justify-center rounded-full bg-accent text-on-accent opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            <ArrowRight className="size-5" />
          </span>
        </span>
        <span className="block px-1 pt-2.5 pb-1">
          <span className="line-clamp-2 text-lg/snug font-bold wrap-anywhere" title={room.name}>
            {room.name}
          </span>
          <RoomDevices count={room.devices} />
        </span>
      </Link>
    </li>
  );
}
