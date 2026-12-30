import type { Room } from "@pqu/shared";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { useIsWide } from "../../ui/useIsWide";
import { useTitle } from "../../ui/useTitle";
import FindView from "../find/FindView";
import SearchBox from "../find/SearchBox";
import HomeView from "../home/HomeView";
import Player from "../player/Player";
import PlayerChoice from "../player/PlayerChoice";
import PlaylistsView from "../playlists/PlaylistsView";
import BottomBar from "../queue/BottomBar";
import MiniPlayer from "../queue/MiniPlayer";
import QueueView from "../queue/QueueView";
import ToastBar from "../queue/ToastBar";
import RoomGate from "./RoomGate";
import Sidebar, { RoomCard } from "./Sidebar";
import { TABS } from "./tabs";

export default function RoomScreen() {
  return <RoomGate>{(room) => <OpenRoom room={room} />}</RoomGate>;
}

/**
 * Phones show one page at a time, with the tabs at the bottom. Wide screens show three
 * panels, which scroll by themselves, above a bar with the controls (T1, T7). The
 * player's place among the elements is the same in both, so turning a tablet never
 * restarts it.
 */
function OpenRoom({ room }: { room: Room }) {
  const isWide = useIsWide();
  const { tab: wanted } = useParams();
  const asked = TABS.find(({ name }) => name === wanted)?.name ?? "home";
  const tab = isWide && asked === "queue" ? "home" : asked;
  // Whether this page plays the room, and whether it may take over for that.
  const [playing, setPlaying] = useState<{ takeover: boolean } | null>(null);
  const [isQueueShown, setIsQueueShown] = useState(true);
  // YouTube asks for a visible player, so the queue cannot be closed around it.
  const hasQueue = isQueueShown || playing !== null;
  useTitle(`${TABS.find(({ name }) => name === tab)!.label} · ${room.name}`);

  return (
    <div
      data-room=""
      className={`flex flex-col gap-4 px-4 pt-3 pb-[calc(11rem+env(safe-area-inset-bottom))] lg:grid lg:h-full lg:grid-rows-[minmax(0,1fr)_5.75rem] lg:gap-2 lg:p-2 lg:pb-0 ${hasQueue ? "lg:grid-cols-[var(--nav)_minmax(0,1fr)_var(--side)]" : "lg:grid-cols-[var(--nav)_minmax(0,1fr)]"}`}
    >
      {isWide ? <Sidebar room={room} tab={tab} /> : <RoomCard room={room} />}

      {/* With enough height only "Up next" scrolls in it. A video here takes that
          height on low screens, so there all of it scrolls, below the video. */}
      <div
        className={`contents lg:col-start-3 lg:row-start-1 lg:min-h-0 lg:flex-col lg:overflow-y-auto lg:rounded-2xl lg:bg-surface lg:[scrollbar-width:thin] ${hasQueue ? "lg:flex" : "lg:hidden"}`}
      >
        {playing ? (
          // Stays in view while the list scrolls: YouTube asks for a visible player.
          <section
            aria-label="Player"
            data-docked
            className="sticky top-0 z-10 -mx-4 bg-page px-4 py-2 lg:mx-0 lg:shrink-0 lg:bg-surface lg:p-3 lg:pb-0 max-lg:short:flex max-lg:short:items-start max-lg:short:gap-4"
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
          // On phones only with the queue, so that the other pages start with their own.
          (isWide || tab === "queue") && (
            <PlayerChoice onPlayHere={(takeover) => setPlaying({ takeover })} />
          )
        )}
        {(isWide || tab === "queue") && <QueueView />}
      </div>

      <div className="contents lg:col-start-2 lg:row-start-1 lg:flex lg:min-h-0 lg:min-w-0 lg:flex-col lg:overflow-hidden lg:rounded-2xl lg:bg-surface lg:pt-2">
        {isWide && <SearchBox className="shrink-0 px-6 xl:px-8" />}
        {/* The key starts each page at its top. The space at the end lets the last videos
            out from under a message. */}
        <div
          key={tab}
          data-scroll=""
          className="min-w-0 lg:min-h-0 lg:flex-1 lg:scroll-pt-16 lg:overflow-y-auto lg:px-6 lg:pb-16 lg:[scrollbar-gutter:stable] lg:[scrollbar-width:thin] xl:px-8"
        >
          {tab === "home" && <HomeView />}
          {tab === "find" && <FindView />}
          {tab === "playlists" && <PlaylistsView />}
        </div>
      </div>

      {isWide ? (
        <BottomBar
          queue={
            playing ? null : { isShown: isQueueShown, toggle: () => setIsQueueShown(!isQueueShown) }
          }
        />
      ) : (
        <nav
          aria-label="Room"
          className="fixed inset-x-0 bottom-0 z-10 flex bg-surface pb-[env(safe-area-inset-bottom)]"
        >
          {TABS.map(({ name, to, label, icon: Icon }) => (
            <Link
              key={name}
              to={to}
              aria-current={name === tab ? "page" : undefined}
              className="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted aria-[current=page]:text-accent-ink short:min-h-11 short:flex-row short:gap-2"
            >
              <Icon aria-hidden className="size-5.5" />
              {label}
            </Link>
          ))}
        </nav>
      )}
      {/* Above the tabs, or the bar. Lets taps through where it is empty. */}
      <div
        className={`pointer-events-none fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 lg:bottom-24 lg:left-[calc(var(--nav)+1rem)] max-lg:short:bottom-[calc(2.75rem+env(safe-area-inset-bottom))] ${hasQueue ? "lg:right-[calc(var(--side)+1rem)]" : "lg:right-2"}`}
      >
        {/* Beside the queue on wide screens, and beside the video on a phone on its side (P10). */}
        <div className="mx-auto max-w-2xl px-4 pb-3 max-lg:short:pl-[23.75rem]">
          <ToastBar />
        </div>
        {!isWide && tab !== "queue" && <MiniPlayer />}
      </div>
    </div>
  );
}
