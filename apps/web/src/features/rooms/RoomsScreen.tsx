import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "react-router";
import { DoorOpen } from "lucide-react";
import { roomsQuery, sessionQuery } from "../../app/queries";
import Empty from "../../ui/Empty";
import LoadProblem from "../../ui/LoadProblem";
import Message from "../../ui/Message";
import { useTitle } from "../../ui/useTitle";
import AdminLink from "../admin/AdminLink";
import RoomAvatar from "./RoomAvatar";
import { devicesText } from "./text";

/** The first screen: choose a room. */
export default function RoomsScreen() {
  useTitle("Rooms");
  const rooms = useQuery(roomsQuery);
  const session = useQuery(sessionQuery);
  const notice = (useLocation().state as { notice?: string } | null)?.notice;

  return (
    <div data-roomy className="space-y-4">
      <h1 className="text-2xl font-bold">Choose a room</h1>
      {notice && <Message look="info">{notice}</Message>}
      {rooms.data ? (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 lg:gap-6">
          {rooms.data.map((room) => (
            <li key={room.id}>
              <Link to={`/enter/${room.id}`} className="group block rounded-xl text-center">
                <RoomAvatar
                  avatar={room.avatar}
                  className="aspect-square w-full rounded-xl text-7xl ring-ink group-hover:ring-4"
                />
                <span className="mt-2 block truncate text-lg font-semibold">{room.name}</span>
                <span className="block text-sm text-muted">
                  {devicesText(room.devices)}
                  {session.data?.id === room.id && ", you are signed in"}
                </span>
              </Link>
            </li>
          ))}
          {rooms.data.length === 0 && (
            <li className="col-span-full">
              <Empty icon={DoorOpen} title="There are no rooms yet">
                <AdminLink className="underline">Create one as admin</AdminLink>
              </Empty>
            </li>
          )}
        </ul>
      ) : rooms.error ? (
        <LoadProblem error={rooms.error} retry={rooms.refetch} />
      ) : (
        <p role="status">Loading rooms…</p>
      )}
    </div>
  );
}
