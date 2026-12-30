import type { Video } from "@pqu/shared";
import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";
import { addVideos } from "../queue/addVideos";
import VideoLabel, {
  channelName,
  videoDetails,
  VideoPicture,
  videoTitle,
} from "../queue/VideoLabel";
import { formatTime } from "../../ui/time";
import { useVideoLayout } from "./layout";
import { BlockedActions, type VersionFor } from "./OtherVersions";
import type { Selection } from "./useSelection";

type Props<T> = {
  videos: T[];
  selection: Selection;
  /** More buttons for each video. */
  actions?: (video: T) => ReactNode;
  /** Before the details of each video. */
  mark?: (video: T) => ReactNode;
  /** Offers other versions of videos that cannot be played, for this. */
  versionsFor?: VersionFor;
};

/** Videos to add to the queue, or to tick: rows or tiles (L7). */
export default function VideoList<T extends Video>(props: Props<T>) {
  const { videos, selection, actions, mark, versionsFor } = props;
  const ready = useRoom((state) => state.ready);
  const isGrid = useVideoLayout() === "grid";
  const Item = isGrid ? Tile : Row;
  return (
    <div className="@container">
      <ul
        className={
          isGrid
            ? "-mx-2 grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-1 sm:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))]"
            : // Side by side only where the titles still have room.
              "grid grid-cols-1 gap-x-10 @min-[52rem]:grid-cols-2 @min-[96rem]:grid-cols-3"
        }
      >
        {videos.map((video) => (
          // The browser skips drawing what is out of view, so long lists stay fast.
          <li
            key={video.id}
            className={`[content-visibility:auto] ${isGrid ? "[contain-intrinsic-size:auto_15rem]" : "[contain-intrinsic-size:auto_4rem]"}`}
          >
            {selection.ids ? (
              <Item
                video={video}
                tick={
                  <input
                    type="checkbox"
                    checked={selection.ids.has(video.id)}
                    onChange={() => selection.toggle(video.id)}
                    className="size-5 shrink-0 accent-primary"
                  />
                }
              />
            ) : (
              <Item
                video={video}
                mark={mark?.(video)}
                buttons={
                  <>
                    {actions?.(video)}
                    {versionsFor && !video.playable && video.title ? (
                      <BlockedActions video={video} use={versionsFor} inRow />
                    ) : (
                      <IconButton
                        icon={Plus}
                        label={`Add ${videoTitle(video)} to the queue`}
                        disabled={!ready || !video.playable}
                        onClick={() => addVideos([video])}
                      />
                    )}
                  </>
                }
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** With a tick, all of it can be pressed to tick it. */
type ItemProps = { video: Video; tick?: ReactNode; buttons?: ReactNode; mark?: ReactNode };

function Row({ video, tick, buttons, mark }: ItemProps) {
  const Box = tick ? "label" : "div";
  return (
    <Box
      data-row=""
      className={`flex min-h-16 items-center py-1.5 ${tick ? "cursor-pointer gap-3" : "gap-1"}`}
    >
      {tick}
      <VideoLabel video={video} mark={mark} />
      {buttons}
    </Box>
  );
}

function Tile({ video, tick, buttons, mark }: ItemProps) {
  const Box = tick ? "label" : "div";
  return (
    <Box
      data-row=""
      className={`relative flex h-full flex-col rounded-xl p-2 hover:bg-hover ${tick ? "cursor-pointer has-checked:bg-raised" : ""}`}
    >
      <span className="relative">
        <VideoPicture video={video} className="w-full rounded-xl!" />
        {video.playable && (
          <span className="absolute right-2 bottom-2 rounded bg-black/80 px-1.5 py-0.5 text-xs font-semibold text-white">
            {formatTime(video.durationSec)}
          </span>
        )}
      </span>
      {tick && (
        <span className="absolute top-3.5 left-3.5 flex rounded-md bg-surface p-1.5">{tick}</span>
      )}
      <span className="mt-2 line-clamp-2 text-sm font-semibold wrap-anywhere" title={video.title}>
        {videoTitle(video)}
      </span>
      <span className="mt-auto flex min-h-11 items-center">
        <span className="min-w-0 flex-1 truncate text-xs text-muted">
          {mark}
          {video.playable ? channelName(video) : videoDetails(video)}
        </span>
        {buttons}
      </span>
    </Box>
  );
}
