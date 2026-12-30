import type { QueueItem } from "@pqu/shared";
import { ListVideo, Play, Trash2 } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { run, useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import DialogAction from "../../ui/DialogAction";
import Empty from "../../ui/Empty";
import MenuButton from "../../ui/MenuButton";
import RowMenu, { MoveAndRemove } from "../../ui/RowMenu";
import SortableList from "../../ui/SortableList";
import Switch from "../../ui/Switch";
import { formatLong } from "../../ui/time";
import { FavoriteChoice } from "../find/FavoriteButton";
import ShuffleButton from "./ShuffleButton";
import VideoLabel, { videoTitle, whoAdded } from "./VideoLabel";

const titleOf = ({ videoId }: QueueItem) => {
  const video = useRoom.getState().videos[videoId];
  return video ? videoTitle(video) : "video";
};
const keyOf = (item: QueueItem) => item.queueId;
const move = (queueId: string, beforeId: string | null) =>
  run({ type: "queue.move", queueId, beforeId });
const renderRow = (item: QueueItem, handle: ReactNode) => <Row item={item} handle={handle} />;

/** Without the shuffle button where the bar of controls has it. */
export default function UpNext({ hasShuffle = true }: { hasShuffle?: boolean }) {
  const ready = useRoom((state) => state.ready);
  const items = useRoom((state) => state.sync.shown.items);
  const { takeTurns, isAutoplay } = useRoom((state) => state.sync.shown);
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
      className="space-y-1 tall:in-data-room:flex tall:in-data-room:min-h-0 tall:in-data-room:flex-1 tall:in-data-room:flex-col"
    >
      <div className="flex shrink-0 items-center gap-1 lg:in-data-room:pt-2 lg:pr-2 lg:pl-4">
        <div className="mr-auto min-w-0">
          <h2 id="up-next" className="text-lg font-extrabold">
            Up next
          </h2>
          <p className="truncate text-xs text-muted empty:hidden">
            {[
              next.length > 0 &&
                `${next.length.toLocaleString("en")} ${next.length === 1 ? "video" : "videos"}`,
              next.length > 0 && formatLong(seconds),
              takeTurns && "Taking turns",
              isAutoplay && "Autoplay",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        {hasShuffle && <ShuffleButton />}
        <MenuButton label="Queue options" title="Queue">
          {(close) => (
            <div className="space-y-4">
              <Switch
                label="Take turns"
                hint="Added videos are placed so that everyone's device gets a turn."
                checked={takeTurns}
                disabled={!ready}
                onChange={(wanted) => run({ type: "queue.setTurns", takeTurns: wanted })}
              />
              <Switch
                label="Autoplay"
                hint="When nothing else is up next, videos from this room's library play."
                checked={isAutoplay}
                disabled={!ready}
                onChange={(wanted) => run({ type: "playback.set", isAutoplay: wanted })}
              />
              <Button
                look="delete"
                icon={Trash2}
                className="w-full"
                disabled={!ready || items.length === 0}
                onClick={() => {
                  close();
                  setClearing(true);
                }}
              >
                Clear the queue
              </Button>
            </div>
          )}
        </MenuButton>
      </div>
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
      <div className="lg:px-1.5 tall:in-data-room:min-h-0 tall:in-data-room:overflow-y-auto tall:in-data-room:pb-2 tall:in-data-room:[scrollbar-width:thin]">
        <SortableList
          id="up-next"
          items={next}
          keyOf={keyOf}
          titleOf={titleOf}
          disabled={!ready}
          onMove={move}
          renderRow={renderRow}
        />
      </div>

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

type RowProps = { item: QueueItem; handle: ReactNode };

function Row({ item, handle }: RowProps) {
  const ready = useRoom((state) => state.ready);
  const video = useRoom((state) => state.videos[item.videoId]);
  const title = titleOf(item);
  return (
    <>
      {handle}
      <VideoLabel
        video={video}
        about={whoAdded(item) || undefined}
        play={{
          disabled: !ready,
          onPlay: () => run({ type: "queue.playNow", queueId: item.queueId }),
        }}
      />
      <RowMenu title={title}>{(close) => <Choices item={item} close={close} />}</RowMenu>
    </>
  );
}

type ChoicesProps = { item: QueueItem; close: () => void };

/** Follows the queue only while it is open. */
function Choices({ item: { queueId }, close }: ChoicesProps) {
  const ready = useRoom((state) => state.ready);
  const items = useRoom((state) => state.sync.shown.items);
  const item = items.find((item) => item.queueId === queueId);
  const video = useRoom((state) => item && state.videos[item.videoId]);
  return (
    <>
      <Button
        look="plain"
        icon={Play}
        className="w-full"
        disabled={!ready || !item}
        onClick={() => {
          run({ type: "queue.playNow", queueId });
          close();
        }}
      >
        Play now
      </Button>
      {video && <FavoriteChoice video={video} className="w-full" />}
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
