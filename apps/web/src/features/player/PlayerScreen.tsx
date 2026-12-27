import type { Room } from "@pqu/shared";
import { useLayoutEffect } from "react";
import { Link } from "react-router";
import NowPlaying from "../queue/NowPlaying";
import ToastBar from "../queue/ToastBar";
import RoomGate from "../rooms/RoomGate";
import { useTitle } from "../../ui/useTitle";
import Player from "./Player";

/** The player in a browser tab of its own, for the TV or laptop. */
export default function PlayerScreen() {
  // Always dark. theme.js looks at the address, which has already changed both times.
  useLayoutEffect(() => {
    window.applyTheme();
    return () => window.applyTheme();
  }, []);
  return <RoomGate>{(room) => <FullPlayer room={room} />}</RoomGate>;
}

function FullPlayer({ room }: { room: Room }) {
  useTitle(`Player · ${room.name}`);
  return (
    // As large as fits, with the controls still in view.
    <main className="mx-auto w-full max-w-[max(24rem,calc((100dvh-19.5rem)*16/9))] space-y-3 p-3">
      <div className="flex items-center justify-between gap-3">
        <h1 className="truncate font-semibold">{room.name}</h1>
        <Link to="/room" className="flex min-h-11 shrink-0 items-center underline">
          Back to the queue
        </Link>
      </div>
      <Player takeover={false} className="w-full" />
      <NowPlaying />
      {/* Not floating: in a low window it could cover the video. */}
      <ToastBar floating={false} />
    </main>
  );
}
