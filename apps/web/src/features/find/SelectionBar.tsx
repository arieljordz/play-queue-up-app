import type { ReactNode } from "react";
import { Check, CheckCheck } from "lucide-react";
import Button from "../../ui/Button";
import type { Selection } from "./useSelection";

type Props = { selection: Selection; onAll: () => void; children: ReactNode };

/** What to do with the ticked videos. Stays in view, however far down they are. */
export default function SelectionBar({ selection, onAll, children }: Props) {
  const count = selection.ids?.size ?? 0;
  return (
    <div className="stick-under -mx-2 px-2 pb-2">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-2 sm:p-3">
        <span role="status" className="mr-auto pl-1 font-medium">
          {count.toLocaleString("en")} selected
        </span>
        <Button look="plain" icon={CheckCheck} onClick={onAll}>
          All
        </Button>
        <Button look="plain" icon={Check} onClick={selection.stop}>
          Done
        </Button>
        <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1 max-sm:*:px-1.5 max-sm:*:text-sm">
          {children}
        </div>
      </div>
    </div>
  );
}
