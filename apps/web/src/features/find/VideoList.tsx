import type { Video } from "@pqu/shared";
import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { useRoom } from "../../live/roomStore";
import IconButton from "../../ui/IconButton";
import { addVideos } from "../queue/addVideos";
import VideoLabel, { videoTitle } from "../queue/VideoLabel";
import type { Selection } from "./useSelection";

type Props<T> = {
  videos: T[];
  selection: Selection;
  /** More buttons for each video. */
  actions?: (video: T) => ReactNode;
};

/** Videos to add to the queue, or to tick. */
export default function VideoList<T extends Video>({ videos, selection, actions }: Props<T>) {
  const ready = useRoom((state) => state.ready);
  return (
    <ul>
      {videos.map((video) => (
        // The browser skips drawing rows that are out of view, so long lists stay fast.
        <li
          key={video.id}
          className="[contain-intrinsic-size:auto_3.5rem] [content-visibility:auto]"
        >
          {selection.ids ? (
            <label className="flex min-h-14 cursor-pointer items-center gap-3 py-1">
              <input
                type="checkbox"
                checked={selection.ids.has(video.id)}
                onChange={() => selection.toggle(video.id)}
                className="size-5 shrink-0 accent-teal-600"
              />
              <VideoLabel video={video} />
            </label>
          ) : (
            <div className="flex min-h-14 items-center gap-1 py-1">
              <VideoLabel video={video} />
              {actions?.(video)}
              <IconButton
                icon={Plus}
                label={`Add ${videoTitle(video)} to the queue`}
                disabled={!ready || !video.playable}
                onClick={() => addVideos([video])}
              />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
