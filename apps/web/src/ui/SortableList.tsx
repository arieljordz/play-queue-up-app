import {
  DragDropContext,
  Draggable,
  Droppable,
  type DraggableProvided,
  type DropResult,
} from "@hello-pangea/dnd";
import { GripVertical } from "lucide-react";
import { memo, useState, type ReactNode } from "react";

type Props<T> = {
  id: string;
  items: T[];
  keyOf: (item: T) => string;
  disabled: boolean;
  /** beforeKey: the item it was dropped in front of, or null at the end. */
  onMove: (key: string, beforeKey: string | null) => void;
  /** One row, without its handle. Keep it a stable function, so long lists stay fast. */
  renderRow: (item: T, handle: ReactNode) => ReactNode;
  /** For screen readers. */
  titleOf: (item: T) => string;
};

/** A list to put in order by dragging, or with the space bar and arrow keys. */
export default function SortableList<T>(props: Props<T>) {
  const { id, items, keyOf, disabled, onMove, renderRow, titleOf } = props;
  // The list as it was when dragging began. It holds still under the finger while
  // others change it.
  const [held, setHeld] = useState<T[] | null>(null);
  const list = held ?? items;

  const drop = ({ source, destination }: DropResult) => {
    setHeld(null);
    const moved = list[source.index];
    if (!moved || !destination || destination.index === source.index) return;
    const next = list.filter((item) => item !== moved)[destination.index];
    onMove(keyOf(moved), next ? keyOf(next) : null);
  };

  return (
    <DragDropContext onBeforeDragStart={() => setHeld(items)} onDragEnd={drop}>
      <Droppable droppableId={id}>
        {({ innerRef, droppableProps, placeholder }) => (
          <ul ref={innerRef} {...droppableProps}>
            {list.map((item, index) => (
              <Draggable
                key={keyOf(item)}
                draggableId={keyOf(item)}
                index={index}
                isDragDisabled={disabled}
              >
                {(provided, { isDragging }) => (
                  <Row
                    item={item}
                    dragRef={provided.innerRef}
                    dragProps={provided.draggableProps}
                    handleProps={provided.dragHandleProps}
                    isDragging={isDragging}
                    renderRow={renderRow as RowProps["renderRow"]}
                    titleOf={titleOf as RowProps["titleOf"]}
                  />
                )}
              </Draggable>
            ))}
            {placeholder}
          </ul>
        )}
      </Droppable>
    </DragDropContext>
  );
}

type RowProps = {
  item: unknown;
  dragRef: DraggableProvided["innerRef"];
  dragProps: DraggableProvided["draggableProps"];
  handleProps: DraggableProvided["dragHandleProps"];
  isDragging: boolean;
  renderRow: (item: unknown, handle: ReactNode) => ReactNode;
  titleOf: (item: unknown) => string;
};

const Row = memo(function Row(props: RowProps) {
  const { item, dragRef, dragProps, handleProps, isDragging, renderRow, titleOf } = props;
  return (
    <li
      ref={dragRef}
      {...dragProps}
      data-row={isDragging ? "dragging" : ""}
      className={`flex items-center gap-1 rounded-lg py-1.5 ${isDragging ? "bg-raised shadow-lg" : ""}`}
    >
      {renderRow(
        item,
        <span
          {...handleProps}
          aria-label={`Move ${titleOf(item)}`}
          className="on-row flex h-11 w-8 shrink-0 mouse:-mr-1 mouse:w-6 items-center justify-center rounded-lg"
        >
          <GripVertical aria-hidden className="size-5" />
        </span>,
      )}
    </li>
  );
});
