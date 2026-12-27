import type { Room } from "@pqu/shared";
import { useMutation } from "@tanstack/react-query";
import { ListMusic, ListVideo, LogOut, QrCode, Search, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Link, useOutletContext, useParams } from "react-router";
import { api, queryClient } from "../../app/api";
import { sessionQuery } from "../../app/queries";
import { showToast, useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import { useIsWide } from "../../ui/useIsWide";
import { useTitle } from "../../ui/useTitle";
import FindView from "../find/FindView";
import Player from "../player/Player";
import PlayerChoice from "../player/PlayerChoice";
import PlaylistsView from "../playlists/PlaylistsView";
import QueueView from "../queue/QueueView";
import MiniPlayer from "../queue/MiniPlayer";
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
  const slot = useOutletContext<HTMLElement | null>();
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
      className="flex flex-col gap-4 sm:gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_var(--side)] lg:gap-x-8 lg:gap-y-6 pane:h-full pane:grid-rows-[minmax(0,1fr)]"
    >
      {isWide && slot ? createPortal(<Header room={room} />, slot) : <Header room={room} />}

      {/* On wide screens it stays in view while the library scrolls, and scrolls by itself. */}
      <div className="contents lg:sticky lg:top-4 lg:col-start-2 lg:row-start-1 lg:-m-1.5 lg:block lg:max-h-[calc(100dvh-2rem)] pane:max-h-full lg:space-y-6 lg:self-start lg:overflow-y-auto lg:p-1.5 lg:[scrollbar-width:thin]">
        {playing ? (
          // Stays in view while the list scrolls: YouTube asks for a visible player.
          <section
            aria-label="Player"
            data-docked
            className="sticky top-0 z-10 -mx-4 bg-page px-4 py-2 lg:mx-0 lg:px-0 max-lg:short:flex max-lg:short:items-start max-lg:short:gap-4"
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
          // On phones only with the queue, so that Find starts with its box.
          (isWide || tab === "queue") && (
            <PlayerChoice onPlayHere={(takeover) => setPlaying({ takeover })} />
          )
        )}
        {(isWide || tab === "queue") && <QueueView />}
      </div>

      <div className="contents lg:col-start-1 lg:row-start-1 lg:block lg:min-w-0 lg:space-y-6 pane:flex pane:min-h-0 pane:flex-col pane:space-y-2">
        <nav
          aria-label="Room"
          className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-page pb-[env(safe-area-inset-bottom)] lg:static lg:gap-1 lg:border-t-0 lg:border-b lg:pb-0"
        >
          {TABS.map(({ name, to, label, icon: Icon }) => (
            <Link
              key={name}
              to={to}
              aria-current={name === tab ? "page" : undefined}
              className={`flex min-h-14 flex-1 flex-col items-center justify-center border-t-2 border-transparent text-xs font-medium aria-[current=page]:border-accent max-lg:short:min-h-11 max-lg:short:flex-row max-lg:short:gap-2 lg:min-h-11 lg:flex-none lg:flex-row lg:gap-2 lg:border-t-0 lg:border-b-2 lg:px-4 lg:text-base ${name === "queue" ? "lg:hidden" : ""}`}
            >
              <Icon aria-hidden className={`size-5 ${name === tab ? "fill-current" : ""}`} />
              {label}
            </Link>
          ))}
        </nav>
        {/* The tabs stay above it. The key starts each page at its top. The space at the
            end lets the last videos out from under a message. */}
        <div
          key={tab}
          className="min-w-0 pane:-mx-2 pane:min-h-0 pane:flex-1 pane:scroll-pt-40 pane:overflow-y-auto pane:px-2 pane:pb-16 pane:[scrollbar-gutter:stable]"
        >
          {tab === "find" && <FindView />}
          {tab === "playlists" && <PlaylistsView />}
        </div>
      </div>
      {/* Above the tabs. Lets taps through where it is empty. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 lg:bottom-0 max-lg:short:bottom-[calc(2.75rem+env(safe-area-inset-bottom))]">
        {/* Beside the queue on wide screens, and beside the video on a phone on its side (P10). */}
        <div className="mx-auto max-w-2xl px-4 pb-3 lg:max-w-[150rem] lg:pr-[calc(var(--side)+3rem)] xl:pr-[calc(var(--side)+4rem)] xl:pl-8 max-lg:short:pl-[23.75rem]">
          <ToastBar />
        </div>
        {!isWide && tab !== "queue" && <MiniPlayer />}
      </div>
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
    onError: (error) => showToast(error.message),
  });
  return (
    <>
      <div className="flex items-center justify-between gap-3 lg:border-l lg:border-line lg:pl-6">
        <h1 className="min-w-0">
          <RoomLabel room={room}>
            <span role="status">{ready ? devicesText(devices) : "Connecting…"}</span>
          </RoomLabel>
        </h1>
        <div className="flex shrink-0 gap-2">
          <Button
            look="plain"
            icon={QrCode}
            className="max-[22rem]:[&>svg]:hidden"
            onClick={() => setInviting(true)}
          >
            Invite
          </Button>
          <Button
            look="plain"
            icon={LogOut}
            title="Leave the room"
            onClick={() => leave.mutate()}
            disabled={leave.isPending}
          >
            <span className="max-sm:sr-only">Leave</span>
          </Button>
        </div>
      </div>
      {inviting && <InviteDialog room={room} onClose={() => setInviting(false)} />}
    </>
  );
}
