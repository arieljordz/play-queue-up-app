import {
  DragDropContext,
  Draggable,
  Droppable,
  type DraggableProvided,
  type DropResult,
} from "@hello-pangea/dnd";
import type { QueueItem } from "@pqu/shared";
import { GripVertical, Play, Shuffle, Trash2, X } from "lucide-react";
import { memo, useState } from "react";
import { run, useRoom } from "../../live/roomStore";
import Button from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import IconButton from "../../ui/IconButton";
import VideoLabel from "./VideoLabel";

export default function UpNext() {
  const ready = useRoom((state) => state.ready);
  const items = useRoom((state) => state.sync.shown.items);
  // The list as it was when dragging began. It holds still under the finger while
  // others change the queue.
  const [held, setHeld] = useState<QueueItem[] | null>(null);
  const [clearing, setClearing] = useState(false);
  const list = held ?? items.slice(1);

  const drop = ({ source, destination }: DropResult) => {
    setHeld(null);
    const moved = list[source.index];
    if (!moved || !destination || destination.index === source.index) return;
    const others = list.filter((item) => item !== moved);
    const beforeId = others[destination.index]?.queueId ?? null;
    run({ type: "queue.move", queueId: moved.queueId, beforeId });
  };

  return (
    <section aria-labelledby="up-next" className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 id="up-next" className="font-semibold">
          Up next{list.length > 0 && ` (${list.length.toLocaleString("en")})`}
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
      {list.length === 0 && <p>Nothing yet.</p>}
      <DragDropContext onBeforeDragStart={() => setHeld(items.slice(1))} onDragEnd={drop}>
        <Droppable droppableId="up-next">
          {({ innerRef, droppableProps, placeholder }) => (
            <ul ref={innerRef} {...droppableProps}>
              {list.map((item, index) => (
                <Draggable
                  key={item.queueId}
                  draggableId={item.queueId}
                  index={index}
                  isDragDisabled={!ready}
                >
                  {(provided, { isDragging }) => (
                    <Row
                      item={item}
                      dragRef={provided.innerRef}
                      dragProps={provided.draggableProps}
                      handleProps={provided.dragHandleProps}
                      isDragging={isDragging}
                      ready={ready}
                    />
                  )}
                </Draggable>
              ))}
              {placeholder}
            </ul>
          )}
        </Droppable>
      </DragDropContext>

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

type RowProps = {
  item: QueueItem;
  dragRef: DraggableProvided["innerRef"];
  dragProps: DraggableProvided["draggableProps"];
  handleProps: DraggableProvided["dragHandleProps"];
  isDragging: boolean;
  ready: boolean;
};

const Row = memo(function Row(props: RowProps) {
  const { item, dragRef, dragProps, handleProps, isDragging, ready } = props;
  const video = useRoom((state) => state.videos[item.videoId]);
  const title = video?.title ?? "video";
  return (
    <li
      ref={dragRef}
      {...dragProps}
      className={`flex items-center gap-1 rounded-lg py-1 ${isDragging ? "bg-neutral-200 shadow-lg dark:bg-neutral-800" : ""}`}
    >
      <span
        {...handleProps}
        aria-label={`Move ${title}`}
        className="flex h-11 w-8 shrink-0 items-center justify-center rounded-lg"
      >
        <GripVertical aria-hidden className="size-5" />
      </span>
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
    </li>
  );
});
