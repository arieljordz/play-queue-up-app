import { EllipsisVertical, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Dialog from "./Dialog";
import IconButton from "./IconButton";

type Props = {
  /** Says what is in it, for the button. */
  label: string;
  /** Heads the menu. */
  title: string;
  icon?: LucideIcon;
  className?: string;
  children: (close: () => void) => ReactNode;
};

/** A button with an icon, and the list of choices it opens. */
export default function MenuButton(props: Props) {
  const { label, title, icon = EllipsisVertical, className, children } = props;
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
        icon={icon}
        label={label}
        className={className}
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
