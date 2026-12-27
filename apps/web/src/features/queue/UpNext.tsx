import type { QueueItem } from "@pqu/shared";
import { ListVideo, Shuffle, Trash2, Users } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { run, useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import Chip from "../../ui/Chip";
import Dialog from "../../ui/Dialog";
import DialogAction from "../../ui/DialogAction";
import Empty from "../../ui/Empty";
import IconButton from "../../ui/IconButton";
import RowMenu, { MoveAndRemove } from "../../ui/RowMenu";
import SortableList from "../../ui/SortableList";
import { formatLong } from "../../ui/time";
import FavoriteButton, { FavoriteChoice } from "../find/FavoriteButton";
import VideoLabel, { videoTitle } from "./VideoLabel";

const titleOf = ({ videoId }: QueueItem) => {
  const video = useRoom.getState().videos[videoId];
  return video ? videoTitle(video) : "video";
};
const keyOf = (item: QueueItem) => item.queueId;
const move = (queueId: string, beforeId: string | null) =>
  run({ type: "queue.move", queueId, beforeId });
const renderRow = (item: QueueItem, handle: ReactNode) => <Row item={item} handle={handle} />;
const renderNarrow = (item: QueueItem, handle: ReactNode) => (
  <Row item={item} handle={handle} narrow />
);

/** Narrow: beside a large video, where the titles need the room even on a wide screen. */
export default function UpNext({ narrow = false }: { narrow?: boolean }) {
  const ready = useRoom((state) => state.ready);
  const items = useRoom((state) => state.sync.shown.items);
  const takeTurns = useRoom((state) => state.sync.shown.takeTurns);
  const next = useMemo(() => items.slice(1), [items]);
  const videos = useRoom((state) => state.videos);
  const seconds = useMemo(
    () => next.reduce((sum, { videoId }) => sum + (videos[videoId]?.durationSec ?? 0), 0),
    [next, videos],
  );
  const [clearing, setClearing] = useState(false);

  return (
    <section
      aria-labelledby="up-next"
      className="space-y-2 rounded-xl border border-line bg-surface p-2 sm:p-3"
    >
      <div className="@container flex items-center justify-between gap-2 pl-2">
        <div className="min-w-0">
          <h2 id="up-next" className="font-semibold">
            Up next
          </h2>
          {next.length > 0 && (
            <p className="text-xs text-muted">
              <span className="inline-block whitespace-nowrap">
                {next.length.toLocaleString("en")} {next.length === 1 ? "video" : "videos"}
              </span>{" "}
              <span className="inline-block whitespace-nowrap">
                <span className="max-sm:hidden">· </span>
                {formatLong(seconds)}
              </span>
            </p>
          )}
        </div>
        <span className="flex shrink-0">
          <Chip
            title="Take turns"
            aria-pressed={takeTurns}
            disabled={!ready}
            onClick={() => run({ type: "queue.setTurns", takeTurns: !takeTurns })}
          >
            <Users aria-hidden className={`size-4 ${narrow ? "" : "max-[22rem]:hidden"}`} />
            <span className={narrow ? "@max-[18rem]:sr-only" : ""}>Take turns</span>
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
        <p className="px-2 text-sm text-muted">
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
        renderRow={narrow ? renderNarrow : renderRow}
      />

      {clearing && (
        <Dialog title="Clear the queue?" onClose={() => setClearing(false)}>
          <p>This also stops the playing video.</p>
          <DialogAction>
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
          </DialogAction>
        </Dialog>
      )}
    </section>
  );
}

type RowProps = { item: QueueItem; handle: ReactNode; narrow?: boolean };

function Row({ item, handle, narrow = false }: RowProps) {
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
      {/* On phones the title needs the room, so the star is in the menu. */}
      {video && !narrow && (
        <span className="max-sm:hidden">
          <FavoriteButton video={video} />
        </span>
      )}
      <RowMenu title={title}>
        {(close) => <Choices item={item} narrow={narrow} close={close} />}
      </RowMenu>
    </>
  );
}

type ChoicesProps = { item: QueueItem; narrow: boolean; close: () => void };

/** Follows the queue only while it is open. */
function Choices({ item: { queueId }, narrow, close }: ChoicesProps) {
  const ready = useRoom((state) => state.ready);
  const items = useRoom((state) => state.sync.shown.items);
  const item = items.find((item) => item.queueId === queueId);
  const video = useRoom((state) => item && state.videos[item.videoId]);
  return (
    <>
      {video && <FavoriteChoice video={video} className={`w-full ${narrow ? "" : "sm:hidden"}`} />}
      <MoveAndRemove
        keys={items.slice(1).map(keyOf)}
        itemKey={queueId}
        firstLabel="Play next"
        disabled={!ready}
        onMove={move}
        onRemove={() =>
          run(
            { type: "queue.remove", queueId },
            { done: `Removed ${item ? titleOf(item) : "video"}` },
          )
        }
        close={close}
      />
    </>
  );
}
