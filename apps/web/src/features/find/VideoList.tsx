import type { Video } from "@pqu/shared";
import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";
import { addVideos } from "../queue/addVideos";
import VideoLabel, { videoDetails, VideoPicture, videoTitle } from "../queue/VideoLabel";
import { useVideoLayout } from "./layout";
import type { Selection } from "./useSelection";

type Props<T> = {
  videos: T[];
  selection: Selection;
  /** More buttons for each video. */
  actions?: (video: T) => ReactNode;
};

/** Videos to add to the queue, or to tick: rows or tiles (L7). */
export default function VideoList<T extends Video>({ videos, selection, actions }: Props<T>) {
  const ready = useRoom((state) => state.ready);
  const isGrid = useVideoLayout() === "grid";
  const Item = isGrid ? Tile : Row;
  return (
    <ul
      className={
        isGrid
          ? "-mx-2 grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-1 sm:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))]"
          : // Side by side where there is room, instead of a gap in the middle.
            "grid gap-x-8 xl:grid-cols-[repeat(auto-fill,minmax(24rem,1fr))]"
      }
    >
      {videos.map((video) => (
        // The browser skips drawing what is out of view, so long lists stay fast.
        <li
          key={video.id}
          className={`[content-visibility:auto] ${isGrid ? "[contain-intrinsic-size:auto_15rem]" : "[contain-intrinsic-size:auto_3.5rem]"}`}
        >
          {selection.ids ? (
            <Item
              video={video}
              tick={
                <input
                  type="checkbox"
                  checked={selection.ids.has(video.id)}
                  onChange={() => selection.toggle(video.id)}
                  className="size-5 shrink-0 accent-accent"
                />
              }
            />
          ) : (
            <Item
              video={video}
              buttons={
                <>
                  {actions?.(video)}
                  <IconButton
                    icon={Plus}
                    label={`Add ${videoTitle(video)} to the queue`}
                    disabled={!ready || !video.playable}
                    onClick={() => addVideos([video])}
                  />
                </>
              }
            />
          )}
        </li>
      ))}
    </ul>
  );
}

/** With a tick, all of it can be pressed to tick it. */
type ItemProps = { video: Video; tick?: ReactNode; buttons?: ReactNode };

function Row({ video, tick, buttons }: ItemProps) {
  const Box = tick ? "label" : "div";
  return (
    <Box className={`flex min-h-14 items-center py-1 ${tick ? "cursor-pointer gap-3" : "gap-1"}`}>
      {tick}
      <VideoLabel video={video} />
      {buttons}
    </Box>
  );
}

function Tile({ video, tick, buttons }: ItemProps) {
  const Box = tick ? "label" : "div";
  return (
    <Box
      className={`relative flex h-full flex-col rounded-xl p-2 hover:bg-hover ${tick ? "cursor-pointer has-checked:bg-accent-soft" : ""}`}
    >
      <VideoPicture video={video} className="w-full rounded-lg!" />
      {tick && (
        <span className="absolute top-3.5 left-3.5 flex rounded-md bg-surface p-1.5">{tick}</span>
      )}
      <span className="mt-2 line-clamp-2 text-sm font-medium wrap-anywhere" title={video.title}>
        {videoTitle(video)}
      </span>
      <span className="mt-auto flex min-h-11 items-center">
        <span className="min-w-0 flex-1 truncate text-xs text-muted">{videoDetails(video)}</span>
        {buttons}
      </span>
    </Box>
  );
}
