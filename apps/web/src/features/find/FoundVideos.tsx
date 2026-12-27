import type { Video } from "@pqu/shared";
import { useState, type ReactNode } from "react";
import { useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import { addVideos } from "../queue/addVideos";
import { saveVideos } from "./saveVideos";
import SelectionBar from "./SelectionBar";
import { useSelection } from "./useSelection";
import VideoList from "./VideoList";

/** Videos from YouTube, to add one by one or several at once. */
export default function FoundVideos({ videos, title }: { videos: Video[]; title: ReactNode }) {
  const ready = useRoom((state) => state.ready);
  const selection = useSelection();
  const [saving, setSaving] = useState(false);
  const chosen = selection.of(videos);

  const save = async () => {
    setSaving(true);
    await saveVideos(chosen.map((video) => video.id));
    setSaving(false);
    selection.stop();
  };

  return (
    <div className="space-y-2">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 className="min-w-0 truncate font-semibold">{title}</h2>
        {!selection.ids && videos.length > 0 && (
          <Button look="plain" onClick={() => selection.set([])}>
            Select
          </Button>
        )}
      </div>
      {selection.ids && (
        <SelectionBar
          selection={selection}
          onAll={() => selection.set(videos.map((video) => video.id))}
        >
          <Button look="plain" disabled={chosen.length === 0 || saving} onClick={save}>
            Save to library
          </Button>
          <Button
            disabled={!ready || chosen.length === 0}
            onClick={() => {
              addVideos(chosen);
              selection.stop();
            }}
          >
            Add to queue
          </Button>
        </SelectionBar>
      )}
      <VideoList videos={videos} selection={selection} />
      <p className="text-sm text-neutral-600 dark:text-neutral-400">From YouTube</p>
    </div>
  );
}
