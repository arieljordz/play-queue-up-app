import type { QueueItem } from "@pqu/shared";
import { ListVideo, Shuffle, Trash2, Users } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { run, useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import Chip from "../../ui/Chip";
import Dialog from "../../ui/Dialog";
import Empty from "../../ui/Empty";
import IconButton from "../../ui/IconButton";
import RowMenu, { MoveAndRemove } from "../../ui/RowMenu";
import SortableList from "../../ui/SortableList";
import FavoriteButton from "../find/FavoriteButton";
import VideoLabel, { videoTitle } from "./VideoLabel";

const titleOf = ({ videoId }: QueueItem) => {
  const video = useRoom.getState().videos[videoId];
  return video ? videoTitle(video) : "video";
};
const keyOf = (item: QueueItem) => item.queueId;
const move = (queueId: string, beforeId: string | null) =>
  run({ type: "queue.move", queueId, beforeId });
const renderRow = (item: QueueItem, handle: ReactNode) => <Row item={item} handle={handle} />;

export default function UpNext() {
  const ready = useRoom((state) => state.ready);
  const items = useRoom((state) => state.sync.shown.items);
  const takeTurns = useRoom((state) => state.sync.shown.takeTurns);
  const next = useMemo(() => items.slice(1), [items]);
  const [clearing, setClearing] = useState(false);

  return (
    <section aria-labelledby="up-next" className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 id="up-next" className="font-semibold">
          Up next{next.length > 0 && ` (${next.length.toLocaleString("en")})`}
        </h2>
        <span className="flex shrink-0">
          <Chip
            aria-pressed={takeTurns}
            disabled={!ready}
            onClick={() => run({ type: "queue.setTurns", takeTurns: !takeTurns })}
          >
            <Users aria-hidden className="size-4" />
            Take turns
          </Chip>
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
            className="text-accent-ink"
            disabled={!ready || items.length === 0}
            onClick={() => setClearing(true)}
          />
        </span>
      </div>
      {takeTurns && (
        <p className="text-sm text-muted">
          Added videos are placed so that everyone&apos;s device gets a turn.
        </p>
      )}
      {next.length === 0 && (
        <Empty
          icon={ListVideo}
          title={items.length === 0 ? "The queue is empty" : "Nothing is up next"}
        >
          Add videos from{" "}
          <Link to="/room/find" className="underline">
            Find
          </Link>{" "}
          or{" "}
          <Link to="/room/playlists" className="underline">
            Playlists
          </Link>
          .
        </Empty>
      )}
      <SortableList
        id="up-next"
        items={next}
        keyOf={keyOf}
        titleOf={titleOf}
        disabled={!ready}
        onMove={move}
        renderRow={renderRow}
      />

      {clearing && (
        <Dialog title="Clear the queue?" onClose={() => setClearing(false)}>
          <p>This also stops the playing video.</p>
          <Button
            look="danger"
            icon={Trash2}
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
      <VideoLabel
        video={video}
        addedBy={item.addedBy}
        play={{
          disabled: !ready,
          onPlay: () => run({ type: "queue.playNow", queueId: item.queueId }),
        }}
      />
      {video && <FavoriteButton video={video} />}
      <RowMenu title={title}>{(close) => <Choices item={item} close={close} />}</RowMenu>
    </>
  );
}

/** Follows the queue only while it is open. */
function Choices({ item: { queueId }, close }: { item: QueueItem; close: () => void }) {
  const ready = useRoom((state) => state.ready);
  const items = useRoom((state) => state.sync.shown.items);
  const video = items.find((item) => item.queueId === queueId);
  return (
    <MoveAndRemove
      keys={items.slice(1).map(keyOf)}
      itemKey={queueId}
      firstLabel="Play next"
      disabled={!ready}
      onMove={move}
      onRemove={() =>
        run(
          { type: "queue.remove", queueId },
          { done: `Removed ${video ? titleOf(video) : "video"}` },
        )
      }
      close={close}
    />
  );
}
