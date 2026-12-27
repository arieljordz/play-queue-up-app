import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  EllipsisVertical,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import Button from "./Button";
import Dialog from "./Dialog";
import IconButton from "./IconButton";
import { beforeAt } from "./order";

type MenuProps = {
  /** Shown in full, since a row may cut it off. */
  title: string;
  children: (close: () => void) => ReactNode;
};

/** The "more" button of a row in a list, and what it opens. */
export default function RowMenu({ title, children }: MenuProps) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  // Moving a row makes the browser forget the focus, so it is given back after that.
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      return;
    }
    if (!wasOpen.current) return;
    wasOpen.current = false;
    const timer = setTimeout(() => {
      if (document.activeElement === document.body) button.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [open]);
  return (
    <>
      <IconButton
        ref={button}
        icon={EllipsisVertical}
        label={`Move or remove ${title}`}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      />
      {open && (
        <Dialog title={title} onClose={close}>
          {children(close)}
        </Dialog>
      )}
    </>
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
        <Choice icon={ArrowUp} disabled={isFirst} onClick={() => moveTo(place - 1)}>
          Up
        </Choice>
        <Choice icon={ArrowDown} disabled={isLast} onClick={() => moveTo(place + 1)}>
          Down
        </Choice>
        <Choice icon={ArrowUpToLine} disabled={isFirst} onClick={andClose(() => moveTo(0))}>
          {firstLabel}
        </Choice>
        <Choice icon={ArrowDownToLine} disabled={isLast} onClick={andClose(() => moveTo(last))}>
          To the end
        </Choice>
      </div>
      <Choice
        icon={Trash2}
        look="delete"
        className="w-full"
        disabled={disabled}
        onClick={andClose(onRemove)}
      >
        Remove
      </Choice>
    </div>
  );
}

function Choice({
  icon: Icon,
  className = "",
  children,
  ...props
}: ComponentProps<typeof Button> & { icon: LucideIcon }) {
  return (
    <Button
      look="plain"
      className={`flex items-center justify-center gap-2 ${className}`}
      {...props}
    >
      <Icon aria-hidden className="size-5 shrink-0" />
      {children}
    </Button>
  );
}
