import type { QueueItem } from "@pqu/shared";
import { Play, Shuffle, Trash2, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { run, useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import IconButton from "../../ui/IconButton";
import SortableList from "../../ui/SortableList";
import VideoLabel, { videoTitle } from "./VideoLabel";

const titleOf = ({ videoId }: QueueItem) => {
  const video = useRoom.getState().videos[videoId];
  return video ? videoTitle(video) : "video";
};
const keyOf = (item: QueueItem) => item.queueId;
const renderRow = (item: QueueItem, handle: ReactNode) => <Row item={item} handle={handle} />;

export default function UpNext() {
  const ready = useRoom((state) => state.ready);
  const items = useRoom((state) => state.sync.shown.items);
  const next = useMemo(() => items.slice(1), [items]);
  const [clearing, setClearing] = useState(false);

  return (
    <section aria-labelledby="up-next" className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 id="up-next" className="font-semibold">
          Up next{next.length > 0 && ` (${next.length.toLocaleString("en")})`}
        </h2>
        <span className="flex">
          <IconButton
            icon={Shuffle}
            label="Shuffle"
            disabled={!ready || items.length < 3}
            onClick={() =>
              run(
                { type: "queue.shuffle", seed: Math.floor(Math.random() * 2 ** 32) },
                { done: "Shuffled" },
              )
            }
          />
          <IconButton
            icon={Trash2}
            label="Clear the queue"
            disabled={!ready || items.length === 0}
            onClick={() => setClearing(true)}
          />
        </span>
      </div>
      {next.length === 0 && <p>Nothing yet.</p>}
      <SortableList
        id="up-next"
        items={next}
        keyOf={keyOf}
        titleOf={titleOf}
        disabled={!ready}
        onMove={(queueId, beforeId) => run({ type: "queue.move", queueId, beforeId })}
        renderRow={renderRow}
      />

      {clearing && (
        <Dialog title="Clear the queue?" onClose={() => setClearing(false)}>
          <p>This also stops the playing video.</p>
          <Button
            look="danger"
            onClick={() => {
              setClearing(false);
              run({ type: "queue.clear" }, { done: "Queue cleared" });
            }}
          >
            Clear
          </Button>
        </Dialog>
      )}
    </section>
  );
}

function Row({ item, handle }: { item: QueueItem; handle: ReactNode }) {
  const ready = useRoom((state) => state.ready);
  const video = useRoom((state) => state.videos[item.videoId]);
  const title = titleOf(item);
  return (
    <>
      {handle}
      <VideoLabel video={video} />
      <IconButton
        icon={Play}
        label={`Play ${title} now`}
        disabled={!ready}
        onClick={() => run({ type: "queue.playNow", queueId: item.queueId })}
      />
      <IconButton
        icon={X}
        label={`Remove ${title}`}
        disabled={!ready}
        onClick={() =>
          run({ type: "queue.remove", queueId: item.queueId }, { done: `Removed ${title}` })
        }
      />
    </>
  );
}
