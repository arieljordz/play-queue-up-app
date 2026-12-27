import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "react-router";
import { roomsQuery, sessionQuery } from "../../app/queries";
import LoadProblem from "../../ui/LoadProblem";
import Message from "../../ui/Message";
import { useTitle } from "../../ui/useTitle";
import RoomLabel from "./RoomLabel";
import { devicesText } from "./text";

/** The first screen: choose a room. */
export default function RoomsScreen() {
  useTitle("Rooms");
  const rooms = useQuery(roomsQuery);
  const session = useQuery(sessionQuery);
  const notice = (useLocation().state as { notice?: string } | null)?.notice;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Choose a room</h1>
      {notice && <Message look="info">{notice}</Message>}
      {rooms.data ? (
        <ul className="space-y-2">
          {rooms.data.map((room) => (
            <li key={room.id}>
              <Link
                to={`/enter/${room.id}`}
                className="block rounded-xl bg-neutral-100 p-4 hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800"
              >
                <RoomLabel room={room}>
                  {devicesText(room.devices)}
                  {session.data?.id === room.id && ", you are signed in"}
                </RoomLabel>
              </Link>
            </li>
          ))}
          {rooms.data.length === 0 && (
            <li>
              There are no rooms yet.{" "}
              <Link to="/admin" className="underline">
                Create one as admin
              </Link>
              .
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
