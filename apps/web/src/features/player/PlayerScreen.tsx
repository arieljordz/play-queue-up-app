import type { Room } from "@pqu/shared";
import { useLayoutEffect } from "react";
import { useRoom } from "../../live/roomStore";
import UpNext from "../queue/UpNext";
import RoomGate from "../rooms/RoomGate";
import { useTitle } from "../../ui/useTitle";
import JoinCode from "./JoinCode";
import Player from "./Player";
import PlayerBar from "./PlayerBar";

/** The player in a browser tab of its own, for the TV or laptop. */
export default function PlayerScreen() {
  // Always dark. theme.js looks at the address, which has already changed both times.
  useLayoutEffect(() => {
    window.applyTheme();
    return () => window.applyTheme();
  }, []);
  return <RoomGate>{(room) => <FullPlayer room={room} />}</RoomGate>;
}

/**
 * The video goes from edge to edge, with one bar of controls below it. The queue takes
 * what the video cannot use: beside it in a wide window, below it on an upright phone.
 * On a screen shaped like the video nothing is left, so only the video shows (P11).
 */
function FullPlayer({ room }: { room: Room }) {
  useTitle(`Player · ${room.name}`);
  const loaded = useRoom((state) => state.sync.rev >= 0);
  return (
    <main className="grid h-dvh min-h-72 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_var(--bar)] overflow-hidden pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] [--bar:5.5rem] short:[--bar:4rem] beside:grid-cols-[minmax(0,1fr)_clamp(20rem,calc(100vw-(100dvh-var(--bar))*16/9),44rem)] stacked:grid-rows-[auto_auto_minmax(0,1fr)]">
      <Player takeover={false} full idle={<JoinCode room={room} />} />
      <PlayerBar room={room} />
      <div className="hidden overflow-y-auto p-2 [scrollbar-width:thin] beside:col-start-2 beside:row-start-1 beside:block stacked:block">
        {loaded ? <UpNext /> : <p role="status">Loading the queue…</p>}
      </div>
    </main>
  );
}
