import { FEW_SEARCHES, UNITS_PER_DAY, type UsageReport } from "@pqu/shared";
import { useQuery } from "@tanstack/react-query";
import { usageQuery } from "../../app/queries";
import LoadProblem from "../../ui/LoadProblem";
import Message from "../../ui/Message";
import { formatLong } from "../../ui/time";
import { useNow } from "../../ui/useNow";
import RoomAvatar from "../rooms/RoomAvatar";
import SearchDays from "./SearchDays";

const CONSOLE = "https://console.cloud.google.com/apis/api/youtube.googleapis.com/quotas";
const number = (value: number) => value.toLocaleString("en");

/** How much of YouTube's daily allowance is used (A7). */
export default function YouTubeUsage() {
  const { data, error, refetch } = useQuery(usageQuery);
  if (!data) {
    return error ? (
      <LoadProblem error={error} retry={refetch} />
    ) : (
      <p role="status">Loading the usage…</p>
    );
  }
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">YouTube usage</h2>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Today usage={data} />
        <section className="space-y-3 rounded-xl border border-line bg-surface p-4">
          <h3 className="font-semibold">Last {data.days.length} days</h3>
          <SearchDays days={data.days} perDay={data.perDay} />
        </section>
      </div>
      <Rooms usage={data} />
      <div className="space-y-2 text-sm text-muted">
        <p>
          Other YouTube calls today: {number(data.units)} of {number(UNITS_PER_DAY)}. These are for
          links, playlists and video details.
        </p>
        <p>
          Counted by this app. Other uses of the same API key are not seen here.{" "}
          <a href={CONSOLE} target="_blank" rel="noreferrer" className="underline">
            Exact figures in Google Cloud
          </a>
        </p>
      </div>
    </div>
  );
}

function Today({ usage }: { usage: UsageReport }) {
  const now = useNow();
  const { searches, perDay, refused, resetsAt } = usage;
  const left = refused ? 0 : Math.max(0, perDay - searches);
  const time = new Date(resetsAt).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" });
  return (
    <section className="space-y-3 rounded-xl border border-line bg-surface p-4">
      <h3 className="font-semibold">Searches today</h3>
      {refused ? (
        <p className="text-2xl font-bold">YouTube says the limit is reached</p>
      ) : (
        <p>
          <span className="text-4xl font-bold">{number(searches)}</span>{" "}
          <span className="text-muted">of {number(perDay)}</span>
        </p>
      )}
      <Bar share={refused ? 1 : searches / perDay} look={barLook(left)} className="h-3" />
      {refused && (
        <p className="text-sm text-muted">
          The app itself counted {number(searches)} of {number(perDay)}.
        </p>
      )}
      <p className="text-sm text-muted">
        Counting starts again at {time}, in{" "}
        {formatLong(Math.max(0, Math.floor((resetsAt - now) / 1000)))}.
      </p>
      {left <= FEW_SEARCHES && (
        <Message look="info">
          {left === 0
            ? "No searches are left for today."
            : `Only ${left} ${left === 1 ? "search is" : "searches are"} left for today.`}{" "}
          Pasting a YouTube link still works.
        </Message>
      )}
    </section>
  );
}

function Rooms({ usage: { rooms, perRoom, deletedRooms } }: { usage: UsageReport }) {
  return (
    <section className="space-y-3">
      <h3 className="font-semibold">By room, today</h3>
      {rooms.length === 0 && <p className="text-muted">There are no rooms yet.</p>}
      <ul className="grid grid-cols-1 gap-x-8 gap-y-3 lg:grid-cols-2">
        {rooms.map((room) => (
          <li key={room.id} className="flex items-center gap-3">
            <RoomAvatar avatar={room.avatar} className="size-10 rounded-lg text-xl" />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="flex justify-between gap-3">
                <span className="truncate font-medium">{room.name}</span>
                <span className="shrink-0 text-sm text-muted">
                  {number(room.searches)} of {number(perRoom)}
                </span>
              </p>
              <Bar
                share={room.searches / perRoom}
                look={room.searches >= perRoom ? "bg-accent" : "bg-ink"}
                className="h-1.5"
              />
            </div>
          </li>
        ))}
      </ul>
      {deletedRooms > 0 && (
        <p className="text-sm text-muted">
          {number(deletedRooms)} more in rooms that were deleted today.
        </p>
      )}
    </section>
  );
}

const barLook = (left: number) =>
  left === 0 ? "bg-accent" : left <= FEW_SEARCHES ? "bg-warning" : "bg-ink";

/** Only for the eyes: the numbers are always beside it. */
function Bar({ share, look, className }: { share: number; look: string; className: string }) {
  return (
    <div aria-hidden className={`overflow-hidden rounded-full bg-line ${className}`}>
      <div
        className={`h-full rounded-full ${look}`}
        style={{ width: `${Math.min(1, share) * 100}%` }}
      />
    </div>
  );
}
