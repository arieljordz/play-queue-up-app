import { useQuery } from "@tanstack/react-query";
import { DoorOpen } from "lucide-react";
import { Link, Navigate } from "react-router";
import { roomsQuery } from "../../app/queries";
import Empty from "../../ui/Empty";
import LoadProblem from "../../ui/LoadProblem";
import RoomLabel from "../rooms/RoomLabel";
import { devicesText } from "../rooms/text";
import RoomLibrary from "./RoomLibrary";

/** Choose a room, then manage its library (A5). */
export default function ManageLibrary({ roomId }: { roomId: string | undefined }) {
  const { data: rooms, error, refetch } = useQuery(roomsQuery);
  if (!rooms) {
    return error ? (
      <LoadProblem error={error} retry={refetch} />
    ) : (
      <p role="status">Loading rooms…</p>
    );
  }
  if (roomId) {
    const room = rooms.find(({ id }) => id === roomId);
    // It was deleted meanwhile.
    if (!room) return <Navigate to="/admin/library" replace />;
    return <RoomLibrary key={room.id} room={room} others={rooms.filter((r) => r !== room)} />;
  }
  if (rooms.length === 0) {
    return (
      <Empty icon={DoorOpen} title="There are no rooms yet">
        Each room has its own library. Create a room first.
      </Empty>
    );
  }
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Whose library?</h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rooms.map((room) => (
          <li key={room.id}>
            <Link
              to={`/admin/library/${room.id}`}
              className="block rounded-xl border border-line bg-surface p-4 hover:bg-hover"
            >
              <RoomLabel room={room}>{devicesText(room.devices)}</RoomLabel>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
