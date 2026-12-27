import type { ReactNode } from "react";
import { Check, CheckCheck } from "lucide-react";
import Button from "../../ui/Button";
import type { Selection } from "./useSelection";

type Props = { selection: Selection; onAll: () => void; children: ReactNode };

/** What to do with the ticked videos. */
export default function SelectionBar({ selection, onAll, children }: Props) {
  const count = selection.ids?.size ?? 0;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-3">
      <span role="status" className="mr-auto min-w-28 font-medium">
        {count.toLocaleString("en")} selected
      </span>
      <Button look="plain" icon={CheckCheck} onClick={onAll}>
        All
      </Button>
      {children}
      <Button look="plain" icon={Check} onClick={selection.stop}>
        Done
      </Button>
    </div>
  );
}
