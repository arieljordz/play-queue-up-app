import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import Button from "./Button";
import MenuButton from "./MenuButton";
import { beforeAt } from "./order";

type MenuProps = {
  /** Shown in full, since a row may cut it off. */
  title: string;
  children: (close: () => void) => ReactNode;
};

/** The "more" button of a row in a list that can be put in order. */
export default function RowMenu({ title, children }: MenuProps) {
  return (
    <MenuButton label={`Move or remove ${title}`} title={title} className="on-row">
      {children}
    </MenuButton>
  );
}

type Props = {
  /** The whole list, in order. */
  keys: string[];
  itemKey: string;
  /** What being first means here. */
  firstLabel: string;
  disabled?: boolean;
  /** The same as in SortableList. */
  onMove: (key: string, beforeKey: string | null) => void;
  onRemove: () => void;
  close: () => void;
};

/** Does with taps what dragging does (T4). Up and Down stay open, to go several places. */
export function MoveAndRemove(props: Props) {
  const { keys, itemKey, firstLabel, disabled = false, onMove, onRemove, close } = props;
  const place = keys.indexOf(itemKey);
  const last = keys.length - 1;
  const moveTo = (to: number) => onMove(itemKey, beforeAt(keys, itemKey, to));
  const isFirst = disabled || place <= 0;
  const isLast = disabled || place < 0 || place >= last;
  const andClose = (act: () => void) => () => {
    act();
    close();
  };

  return (
    <div className="space-y-3">
      <p role="status" className="text-sm text-muted">
        {(place + 1).toLocaleString("en")} of {keys.length.toLocaleString("en")}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button look="plain" icon={ArrowUp} disabled={isFirst} onClick={() => moveTo(place - 1)}>
          Up
        </Button>
        <Button look="plain" icon={ArrowDown} disabled={isLast} onClick={() => moveTo(place + 1)}>
          Down
        </Button>
        <Button
          look="plain"
          icon={ArrowUpToLine}
          disabled={isFirst}
          onClick={andClose(() => moveTo(0))}
        >
          {firstLabel}
        </Button>
        <Button
          look="plain"
          icon={ArrowDownToLine}
          disabled={isLast}
          onClick={andClose(() => moveTo(last))}
        >
          To the end
        </Button>
      </div>
      <Button
        icon={Trash2}
        look="delete"
        className="w-full"
        disabled={disabled}
        onClick={andClose(onRemove)}
      >
        Remove
      </Button>
    </div>
  );
}
