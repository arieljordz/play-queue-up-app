import type { Room } from "@pqu/shared";
import { useMutation } from "@tanstack/react-query";
import { ListMusic, ListVideo, Search, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { api, queryClient } from "../../app/api";
import { sessionQuery } from "../../app/queries";
import { useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import Message from "../../ui/Message";
import { useIsWide } from "../../ui/useIsWide";
import { useTitle } from "../../ui/useTitle";
import FindView from "../find/FindView";
import Player from "../player/Player";
import PlayerChoice from "../player/PlayerChoice";
import PlaylistsView from "../playlists/PlaylistsView";
import QueueView from "../queue/QueueView";
import ToastBar from "../queue/ToastBar";
import InviteDialog from "./InviteDialog";
import RoomGate from "./RoomGate";
import RoomLabel from "./RoomLabel";
import { devicesText } from "./text";

export default function RoomScreen() {
  return <RoomGate>{(room) => <OpenRoom room={room} />}</RoomGate>;
}

type Tab = { name: "queue" | "find" | "playlists"; to: string; label: string; icon: LucideIcon };
const TABS: Tab[] = [
  { name: "queue", to: "/room", label: "Queue", icon: ListVideo },
  { name: "find", to: "/room/find", label: "Find", icon: Search },
  { name: "playlists", to: "/room/playlists", label: "Playlists", icon: ListMusic },
];

/**
 * Phones show one page at a time, with the tabs at the bottom. Wide screens always
 * show the queue on the right. The elements stay the same ones in both, so turning
 * a tablet never restarts the player.
 */
function OpenRoom({ room }: { room: Room }) {
  const isWide = useIsWide();
  const { tab: wanted } = useParams();
  const asked = TABS.find(({ name }) => name === wanted)?.name ?? "queue";
  const tab = isWide && asked === "queue" ? "find" : asked;
  // Whether this page plays the room, and whether it may take over for that.
  const [playing, setPlaying] = useState<{ takeover: boolean } | null>(null);
  useTitle(`${TABS.find(({ name }) => name === tab)!.label} · ${room.name}`);

  return (
    <div
      // Tells the page around it to be wide.
      data-wide
      className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-x-8 lg:gap-y-6"
    >
      <Header room={room} />

      <div className="contents lg:col-start-2 lg:row-start-2 lg:block lg:space-y-6">
        {playing ? (
          // Stays in view while the list scrolls: YouTube asks for a visible player.
          <section
            aria-label="Player"
            className="sticky top-0 z-10 -mx-4 bg-white px-4 py-2 lg:mx-0 lg:px-0 dark:bg-neutral-950"
          >
            <Player takeover={playing.takeover} className="mx-auto max-w-sm lg:max-w-none" />
            <button
              type="button"
              onClick={() => setPlaying(null)}
              className="min-h-11 text-sm underline"
            >
              Stop playing here
            </button>
          </section>
        ) : (
          <PlayerChoice onPlayHere={(takeover) => setPlaying({ takeover })} />
        )}
        {(isWide || tab === "queue") && <QueueView />}
      </div>

      <div className="contents lg:col-start-1 lg:row-start-2 lg:block lg:min-w-0 lg:space-y-6">
        <nav
          aria-label="Room"
          className="fixed inset-x-0 bottom-0 z-10 flex border-t border-neutral-300 bg-white pb-[env(safe-area-inset-bottom)] lg:static lg:gap-1 lg:border-t-0 lg:border-b lg:pb-0 dark:border-neutral-700 dark:bg-neutral-950"
        >
          {TABS.map(({ name, to, label, icon: Icon }) => (
            <Link
              key={name}
              to={to}
              aria-current={name === tab ? "page" : undefined}
              className={`flex min-h-14 flex-1 flex-col items-center justify-center border-t-2 border-transparent text-xs font-medium aria-[current=page]:border-teal-600 lg:min-h-11 lg:flex-none lg:flex-row lg:gap-2 lg:border-t-0 lg:border-b-2 lg:px-4 lg:text-base ${name === "queue" ? "lg:hidden" : ""}`}
            >
              <Icon aria-hidden className="size-5" />
              {label}
            </Link>
          ))}
        </nav>
        {tab === "find" && <FindView />}
        {tab === "playlists" && <PlaylistsView />}
      </div>
      <ToastBar />
    </div>
  );
}

function Header({ room }: { room: Room }) {
  const ready = useRoom((state) => state.ready);
  const devices = useRoom((state) => state.devices);
  const [inviting, setInviting] = useState(false);
  const leave = useMutation({
    mutationFn: () => api("DELETE", "/session"),
    onSuccess: () => {
      queryClient.setQueryData(sessionQuery.queryKey, null);
      void queryClient.invalidateQueries({ queryKey: ["rooms"] });
    },
  });
  return (
    <div className="space-y-3 lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0">
          <RoomLabel room={room}>
            <span role="status">{ready ? devicesText(devices) : "Connecting…"}</span>
          </RoomLabel>
        </h1>
        <div className="flex gap-2">
          <Button onClick={() => setInviting(true)}>Invite</Button>
          <Button look="plain" onClick={() => leave.mutate()} disabled={leave.isPending}>
            Leave
          </Button>
        </div>
      </div>
      {leave.error && <Message>{leave.error.message}</Message>}
      {inviting && <InviteDialog room={room} onClose={() => setInviting(false)} />}
    </div>
  );
}
