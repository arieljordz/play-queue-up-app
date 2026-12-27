import { TEST_VIDEOS } from "@pqu/shared";
import { Plus } from "lucide-react";
import { useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import IconButton from "../../ui/IconButton";
import { addVideos } from "./addVideos";
import VideoLabel from "./VideoLabel";

/** Stands in for the search until phase 4. */
export default function TestVideos() {
  const ready = useRoom((state) => state.ready);
  return (
    <section aria-labelledby="test-videos" className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 id="test-videos" className="font-semibold">
          Test videos
        </h2>
        <Button look="plain" disabled={!ready} onClick={() => addVideos(TEST_VIDEOS)}>
          Add all
        </Button>
      </div>
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        Search comes later, and nothing plays yet.
      </p>
      <ul>
        {TEST_VIDEOS.map((video) => (
          <li key={video.id} className="flex items-center gap-1 py-1">
            <VideoLabel video={video} />
            <IconButton
              icon={Plus}
              label={`Add ${video.title}`}
              disabled={!ready}
              onClick={() => addVideos([video])}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
