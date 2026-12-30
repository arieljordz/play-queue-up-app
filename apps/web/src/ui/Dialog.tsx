import * as Radix from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useState, type ReactNode } from "react";
import IconButton from "./IconButton";

type Props = { title: string; onClose: () => void; children: ReactNode };

/** What opened each dialog: a menu is gone once a choice in it has opened the next one. */
const openers = new WeakMap<Element, Element | null>();

/** An open dialog. Render it only while it is needed. */
export default function Dialog({ title, onClose, children }: Props) {
  // Radix would remember it too late, when a field in here already has the focus.
  const [opener] = useState(() => document.activeElement);
  const [before] = useState(() => {
    const menu = opener?.closest('[role="dialog"]');
    return (menu && openers.get(menu)) ?? null;
  });
  const focusOpener = (event: Event) => {
    const target = opener?.isConnected ? opener : before;
    if (!(target instanceof HTMLElement) || !target.isConnected || target === document.body) return;
    event.preventDefault();
    target.focus();
  };
  return (
    <Radix.Root open onOpenChange={(open) => !open && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-20 animate-appear bg-black/60" />
        <Radix.Content
          ref={(element) => {
            if (element) openers.set(element, before ?? opener);
          }}
          aria-describedby={undefined}
          onCloseAutoFocus={focusOpener}
          className="fixed top-1/2 z-20 left-1/2 max-h-[95dvh] w-[calc(100%-2rem)] max-w-md -translate-1/2 animate-appear space-y-4 overflow-y-auto rounded-2xl bg-surface p-5"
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
