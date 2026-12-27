import type { Video } from "@pqu/shared";
import { Library, ListChecks, ListMusic, ListPlus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import AddToPlaylist from "../playlists/AddToPlaylist";
import { addVideos } from "../queue/addVideos";
import LayoutSwitch from "./LayoutSwitch";
import { saveVideos } from "./saveVideos";
import SelectionBar from "./SelectionBar";
import { useSelection } from "./useSelection";
import VideoList from "./VideoList";

type Props = {
  videos: Video[];
  title: ReactNode;
  /** Suggested when making a playlist of them. */
  playlistName?: string;
};

/** Videos from YouTube, to add one by one or several at once. */
export default function FoundVideos({ videos, title, playlistName }: Props) {
  const ready = useRoom((state) => state.ready);
  const selection = useSelection();
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);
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
        <h2 className="mr-auto min-w-0 truncate font-semibold">{title}</h2>
        {!selection.ids && videos.length > 0 && (
          <Button look="plain" icon={ListChecks} onClick={() => selection.set([])}>
            Select
          </Button>
        )}
        {videos.length > 1 && <LayoutSwitch />}
      </div>
      {selection.ids && (
        <SelectionBar
          selection={selection}
          onAll={() => selection.set(videos.map((video) => video.id))}
        >
          <Button
            look="plain"
            icon={Library}
            disabled={chosen.length === 0 || saving}
            onClick={save}
          >
            <span>
              Save<span className="max-sm:sr-only"> to library</span>
            </span>
          </Button>
          <Button
            look="plain"
            icon={ListMusic}
            disabled={chosen.length === 0}
            onClick={() => setPicking(true)}
          >
            <span>
              <span className="max-sm:sr-only">Add to </span>
              <span className="max-sm:capitalize">playlist</span>
            </span>
          </Button>
          <Button
            icon={ListPlus}
            disabled={!ready || chosen.length === 0}
            onClick={() => {
              addVideos(chosen);
              selection.stop();
            }}
          >
            <span>
              <span className="max-sm:sr-only">Add to </span>
              <span className="max-sm:capitalize">queue</span>
            </span>
          </Button>
        </SelectionBar>
      )}
      <VideoList videos={videos} selection={selection} />
      {picking && (
        <AddToPlaylist
          videoIds={chosen.map((video) => video.id)}
          name={playlistName}
          onClose={() => setPicking(false)}
          onDone={() => {
            setPicking(false);
            selection.stop();
          }}
        />
      )}
      <p className="text-sm text-muted">From YouTube</p>
    </div>
  );
}
