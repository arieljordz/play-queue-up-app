import * as Radix from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import Button from "./Button";

type Props = { title: string; onClose: () => void; children: ReactNode };

/** An open dialog. Render it only while it is needed. */
export default function Dialog({ title, onClose, children }: Props) {
  return (
    <Radix.Root open onOpenChange={(open) => !open && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-20 animate-appear bg-black/60" />
        <Radix.Content
          aria-describedby={undefined}
          className="fixed top-1/2 z-20 left-1/2 max-h-[95dvh] w-[calc(100%-2rem)] max-w-md -translate-1/2 animate-appear space-y-4 overflow-y-auto rounded-xl bg-surface p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <Radix.Title className="min-w-0 text-xl font-semibold wrap-anywhere">
              {title}
            </Radix.Title>
            <Radix.Close asChild>
              <Button look="plain">Close</Button>
            </Radix.Close>
          </div>
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
