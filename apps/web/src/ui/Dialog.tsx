import * as Radix from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useState, type ReactNode } from "react";
import IconButton from "./IconButton";

type Props = { title: string; onClose: () => void; children: ReactNode };

/** An open dialog. Render it only while it is needed. */
export default function Dialog({ title, onClose, children }: Props) {
  // Radix would remember it too late, when a field in here already has the focus.
  const [opener] = useState(() => document.activeElement);
  const focusOpener = (event: Event) => {
    if (!(opener instanceof HTMLElement) || !opener.isConnected || opener === document.body) return;
    event.preventDefault();
    opener.focus();
  };
  return (
    <Radix.Root open onOpenChange={(open) => !open && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-20 animate-appear bg-black/60" />
        <Radix.Content
          aria-describedby={undefined}
          onCloseAutoFocus={focusOpener}
          className="fixed top-1/2 z-20 left-1/2 max-h-[95dvh] w-[calc(100%-2rem)] max-w-md -translate-1/2 animate-appear space-y-4 overflow-y-auto rounded-xl bg-surface p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <Radix.Title className="min-w-0 text-xl font-semibold wrap-anywhere">
              {title}
            </Radix.Title>
            <Radix.Close asChild>
              <IconButton icon={X} label="Close" className="-mr-2" />
            </Radix.Close>
          </div>
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
