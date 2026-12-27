import type { Room } from "@pqu/shared";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { NavLink, useParams } from "react-router";
import { api, queryClient } from "../../app/api";
import { sessionQuery } from "../../app/queries";
import { useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import Message from "../../ui/Message";
import Player from "../player/Player";
import PlayerChoice from "../player/PlayerChoice";
import FindView from "../find/FindView";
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

const TABS = [
  { to: "/room", label: "Queue", end: true },
  { to: "/room/find", label: "Find" },
  { to: "/room/playlists", label: "Playlists" },
];

function OpenRoom({ room }: { room: Room }) {
  const ready = useRoom((state) => state.ready);
  const devices = useRoom((state) => state.devices);
  const { tab } = useParams();
  const [inviting, setInviting] = useState(false);
  // Whether this page plays the room, and whether it may take over for that.
  const [playing, setPlaying] = useState<{ takeover: boolean } | null>(null);
  const leave = useMutation({
    mutationFn: () => api("DELETE", "/session"),
    onSuccess: () => {
      queryClient.setQueryData(sessionQuery.queryKey, null);
      void queryClient.invalidateQueries({ queryKey: ["rooms"] });
    },
  });

  return (
    <div className="space-y-6 pb-20">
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
      {playing ? (
        // Stays in view while the list scrolls: YouTube asks for a visible player.
        <section
          aria-label="Player"
          className="sticky top-0 z-10 -mx-4 bg-white px-4 py-2 dark:bg-neutral-950"
        >
          <Player takeover={playing.takeover} className="mx-auto max-w-sm" />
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
      <nav
        aria-label="Room"
        className="flex gap-1 border-b border-neutral-300 dark:border-neutral-700"
      >
        {TABS.map(({ to, label, end = false }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className="flex min-h-11 items-center border-b-2 border-transparent px-4 font-medium aria-[current=page]:border-teal-600"
          >
            {label}
          </NavLink>
        ))}
      </nav>
      {tab === "find" ? <FindView /> : tab === "playlists" ? <PlaylistsView /> : <QueueView />}
      <ToastBar />
      {inviting && <InviteDialog room={room} onClose={() => setInviting(false)} />}
    </div>
  );
}
